import { Router } from 'express';
import { getDb, resetDemoDb } from '../db.ts';
import { attachUser } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const authRouter = Router();

authRouter.get('/personas', (_req, res) => {
  const db = getDb();
  const users = db.prepare(`
    SELECT u.id, u.role, u.name, u.email, u.avatar_initials, u.entity_name, u.phone, u.branch, COALESCE(u.agency_id, 1) AS agency_id,
      CASE
        WHEN u.role = 'agency' THEN (SELECT COUNT(*) FROM properties p WHERE p.agency_id = COALESCE(u.agency_id, 1))
        WHEN u.role = 'agent' THEN (SELECT COUNT(*) FROM properties p WHERE p.assigned_agent_id = u.id)
        ELSE (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id)
      END AS property_count,
      (SELECT p.name || ' — ' || un.unit_number
       FROM leases l
       JOIN units un ON un.id = l.unit_id
       JOIN properties p ON p.id = un.property_id
       WHERE l.tenant_id = u.id AND l.status != 'Ended'
       LIMIT 1) AS active_unit_label,
      CASE
        WHEN u.role = 'landlord' THEN (
          SELECT CASE WHEN COUNT(*) >= 5 AND SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) >= 5 THEN 1 ELSE 0 END
          FROM landlord_onboarding_forms lof
          WHERE lof.landlord_id = u.id
        )
        WHEN u.role = 'tenant' THEN (
          SELECT CASE WHEN COUNT(*) >= 5 AND SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) >= 5 THEN 1 ELSE 0 END
          FROM tenant_onboarding_forms tof
          WHERE tof.tenant_id = u.id
        )
        ELSE 1
      END AS onboarding_verified
    FROM users u
    ORDER BY CASE u.role WHEN 'agency' THEN 1 WHEN 'agent' THEN 2 WHEN 'landlord' THEN 3 ELSE 4 END,
      onboarding_verified DESC,
      u.id ASC
  `).all();

  const agencies = db.prepare(`
    SELECT s.id, s.agency_name, s.trading_as, s.headquarters, s.principal_email,
      (SELECT COUNT(*) FROM users u WHERE u.role = 'agent' AND COALESCE(u.agency_id, 1) = s.id) AS agent_count,
      (SELECT COUNT(*) FROM properties p WHERE COALESCE(p.agency_id, 1) = s.id) AS property_count
    FROM agency_settings s
    ORDER BY s.id ASC
  `).all();

  res.json({ personas: users, agencies });
});

const ROLE_LABELS: Record<string, string> = {
  agency: 'Agency Principal',
  agent: 'Managing Agent',
  landlord: 'Landlord',
  tenant: 'Tenant',
};

// Step 1 Agency Workspace Sign-In (keeps agencies completely isolated — never shown on the same screen)
authRouter.post('/agency-signin', (req, res) => {
  const { identifier, password } = req.body as {
    identifier?: string;
    password?: string;
  };
  if (!identifier || !password) {
    res.status(400).json({ error: 'Agency code or email and password are required' });
    return;
  }
  if (password !== 'demo123') {
    res.status(401).json({ error: 'Invalid agency password (demo password is demo123)' });
    return;
  }

  const raw = identifier.trim().toLowerCase();
  const db = getDb();

  let matchedAgencyId: number | null = null;
  if (raw === 'proppulse' || raw === 'proppulse-sa' || raw === 'proppulse sa' || raw === 'pieter@proppulse.co.za') {
    matchedAgencyId = 1;
  } else if (
    raw === 'seeff' ||
    raw === 'seeff-hermanus' ||
    raw === 'seeff hermanus' ||
    raw === 'hermanus' ||
    raw === 'principal@seeffhermanus.co.za'
  ) {
    matchedAgencyId = 2;
  } else {
    // Also allow matching by agency principal_email, trading_as, or any staff email belonging to that agency
    const bySettings = db.prepare(`
      SELECT id FROM agency_settings
      WHERE LOWER(principal_email) = ? OR LOWER(trading_as) = ? OR LOWER(agency_name) = ?
      LIMIT 1
    `).get(raw, raw, raw) as { id: number } | undefined;
    if (bySettings) {
      matchedAgencyId = bySettings.id;
    } else {
      const byUser = db.prepare(`
        SELECT COALESCE(agency_id, 1) AS agency_id
        FROM users
        WHERE LOWER(email) = ?
        LIMIT 1
      `).get(raw) as { agency_id: number } | undefined;
      if (byUser) matchedAgencyId = byUser.agency_id;
    }
  }

  if (!matchedAgencyId) {
    res.status(401).json({ error: 'Agency not found. Enter your agency code (e.g. seeff-hermanus or proppulse) or agency email.' });
    return;
  }

  const agency = db.prepare(`
    SELECT s.id, s.agency_name, s.trading_as, s.headquarters, s.principal_email,
      (SELECT COUNT(*) FROM users u WHERE u.role = 'agent' AND COALESCE(u.agency_id, 1) = s.id) AS agent_count,
      (SELECT COUNT(*) FROM properties p WHERE COALESCE(p.agency_id, 1) = s.id) AS property_count
    FROM agency_settings s
    WHERE s.id = ?
  `).get(matchedAgencyId);

  if (!agency) {
    res.status(404).json({ error: 'Agency workspace not configured' });
    return;
  }

  res.json({ agency });
});

authRouter.post('/login', (req, res) => {
  const { email, password, expectedRole, expectedAgencyId } = req.body as {
    email?: string;
    password?: string;
    expectedRole?: 'agency' | 'agent' | 'landlord' | 'tenant';
    expectedAgencyId?: number;
  };
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }
  const db = getDb();
  const user = db.prepare(`
    SELECT id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
           entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
           maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
           emergency_contact_name, emergency_contact_phone, branch, COALESCE(agency_id, 1) AS agency_id
    FROM users WHERE LOWER(email) = LOWER(?)
  `).get(email.trim()) as Record<string, unknown> | undefined;

  if (!user || user.password !== password) {
    res.status(401).json({ error: 'Invalid email or password (demo password is demo123)' });
    return;
  }

  // Strictly block cross-agency sign-in (e.g., PropPulse SA user cannot sign in on Seeff Hermanus portal)
  if (expectedAgencyId && Number(user.agency_id || 1) !== Number(expectedAgencyId)) {
    const userAgency = db.prepare('SELECT trading_as FROM agency_settings WHERE id = ?').get(Number(user.agency_id || 1)) as { trading_as?: string } | undefined;
    const targetAgency = db.prepare('SELECT trading_as FROM agency_settings WHERE id = ?').get(Number(expectedAgencyId)) as { trading_as?: string } | undefined;
    const userAgencyName = userAgency?.trading_as || `Agency #${Number(user.agency_id || 1)}`;
    const targetAgencyName = targetAgency?.trading_as || `Agency #${Number(expectedAgencyId)}`;
    res.status(403).json({
      error: `Access denied: ${String(user.name)} belongs to ${userAgencyName} and cannot sign in on the ${targetAgencyName} portal.`,
    });
    return;
  }

  // Strictly block cross-portal sign-in (e.g., a Tenant cannot sign in on the Agency Principal portal)
  if (expectedRole && String(user.role) !== expectedRole) {
    const actualLabel = ROLE_LABELS[String(user.role)] || String(user.role);
    const targetLabel = ROLE_LABELS[expectedRole] || expectedRole;
    res.status(403).json({
      error: `Access denied: ${String(user.name)} is registered as a ${actualLabel} and cannot sign in to the ${targetLabel} portal.`,
    });
    return;
  }

  const { password: _removed, ...safeUser } = user;
  void _removed;
  res.json({ user: safeUser });
});

authRouter.get('/me', attachUser, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let unreadMessages = 0;
  let pendingMaintenanceApprovals = 0;
  let unpaidInvoices = 0;
  let unsignedInspections = 0;
  let pendingApplications = 0;
  let activeLeads = 0;
  let upcomingViewings = 0;
  let pendingLandlordVerifications = 0;
  let pendingTenantVerifications = 0;

  if (user.role === 'agency') {
    const aid = user.agency_id || 1;
    unreadMessages = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM messages m
      LEFT JOIN properties p ON p.id = m.property_id
      LEFT JOIN users pu ON pu.id = m.participant_user_id
      WHERE m.is_read_by_agent = 0 AND COALESCE(p.agency_id, pu.agency_id, 1) = ?
    `).get(aid) as { c: number }).c);
    pendingMaintenanceApprovals = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
    `).get(aid) as { c: number }).c);
    unpaidInvoices = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units u ON u.id = l.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND i.status IN ('Unpaid', 'Overdue', 'Partially Paid')
    `).get(aid) as { c: number }).c);
    unsignedInspections = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN units u ON u.id = i.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND i.status IN ('Scheduled', 'Awaiting Tenant Sign-Off')
    `).get(aid) as { c: number }).c);
    pendingApplications = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')
    `).get(aid) as { c: number }).c);
    activeLeads = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM leads
      WHERE agency_id = ? AND status NOT IN ('Converted', 'Cold / Lost')
    `).get(aid) as { c: number }).c);
    upcomingViewings = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM property_viewings pv
      JOIN properties p ON p.id = pv.property_id
      WHERE p.agency_id = ? AND pv.status = 'Scheduled'
    `).get(aid) as { c: number }).c);
  } else if (user.role === 'agent') {
    unreadMessages = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM messages m
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE m.is_read_by_agent = 0 AND (
        p.assigned_agent_id = ?
        OR m.sender_user_id = ?
        OR EXISTS (
          SELECT 1
          FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties tp ON tp.id = un.property_id
          WHERE l.tenant_id = m.participant_user_id
            AND tp.assigned_agent_id = ?
            AND l.status != 'Ended'
        )
        OR EXISTS (
          SELECT 1
          FROM properties lp
          WHERE lp.landlord_id = m.participant_user_id
            AND lp.assigned_agent_id = ?
        )
      )
    `).get(user.id, user.id, user.id, user.id) as { c: number }).c);
    pendingMaintenanceApprovals = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
    `).get(user.id) as { c: number }).c);
    unpaidInvoices = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units u ON u.id = l.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Unpaid', 'Overdue', 'Partially Paid')
    `).get(user.id) as { c: number }).c);
    unsignedInspections = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN units u ON u.id = i.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Scheduled', 'Awaiting Tenant Sign-Off')
    `).get(user.id) as { c: number }).c);
    pendingApplications = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')
    `).get(user.id) as { c: number }).c);
    activeLeads = Number((db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.status NOT IN ('Converted', 'Cold / Lost')
        AND (
          pp.assigned_agent_id = ?
          OR EXISTS (
            SELECT 1 FROM property_viewings pv
            JOIN properties vp ON vp.id = pv.property_id
            WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?
          )
        )
    `).get(user.id, user.id) as { c: number }).c);
    upcomingViewings = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM property_viewings pv
      JOIN properties p ON p.id = pv.property_id
      WHERE p.assigned_agent_id = ? AND pv.status = 'Scheduled'
    `).get(user.id) as { c: number }).c);
    pendingLandlordVerifications = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM landlord_onboarding_forms
      WHERE assigned_agent_id = ? AND status = 'Submitted'
    `).get(user.id) as { c: number }).c);
    pendingTenantVerifications = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM tenant_onboarding_forms
      WHERE assigned_agent_id = ? AND status = 'Submitted'
    `).get(user.id) as { c: number }).c);
  } else if (user.role === 'landlord') {
    unreadMessages = Number((db.prepare('SELECT COUNT(*) AS c FROM messages WHERE participant_user_id = ? AND is_read_by_participant = 0').get(user.id) as { c: number }).c);
    pendingMaintenanceApprovals = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ? AND mt.landlord_approval_status = 'Pending'
    `).get(user.id) as { c: number }).c);
    pendingApplications = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ? AND a.stage = 'Landlord Review'
    `).get(user.id) as { c: number }).c);
  } else {
    unreadMessages = Number((db.prepare('SELECT COUNT(*) AS c FROM messages WHERE participant_user_id = ? AND is_read_by_participant = 0').get(user.id) as { c: number }).c);
    unpaidInvoices = Number((db.prepare("SELECT COUNT(*) AS c FROM invoices WHERE tenant_id = ? AND status IN ('Unpaid', 'Overdue', 'Partially Paid')").get(user.id) as { c: number }).c);
    unsignedInspections = Number((db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN leases l ON l.id = i.lease_id
      WHERE l.tenant_id = ? AND i.status = 'Awaiting Tenant Sign-Off' AND i.tenant_signed = 0
    `).get(user.id) as { c: number }).c);
  }

  res.json({
    user,
    badges: {
      unreadMessages,
      pendingMaintenanceApprovals,
      unpaidInvoices,
      unsignedInspections,
      pendingApplications,
      activeLeads,
      upcomingViewings,
      pendingLandlordVerifications,
      pendingTenantVerifications,
    },
  });
});

authRouter.post('/reset-demo', (_req, res) => {
  resetDemoDb();
  res.json({ ok: true, message: 'Demo database reset to clean South African portfolio state.' });
});
