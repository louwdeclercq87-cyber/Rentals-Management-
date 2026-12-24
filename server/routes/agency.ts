import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, logAgencyActivity } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const agencyRouter = Router();

agencyRouter.get('/overview', requireRole('agency'), (req: AuthedRequest, res) => {
  const db = getDb();
  const agencyId = req.currentUser!.agency_id || 1;

  const settings = db.prepare('SELECT * FROM agency_settings WHERE id = ?').get(agencyId)
    || db.prepare('SELECT * FROM agency_settings WHERE id = 1').get();

  // Portfolio-wide KPIs (strictly scoped to this agency)
  const unitStats = db.prepare(`
    SELECT
      COUNT(*) AS total_units,
      SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied_units
    FROM units un
    JOIN properties p ON p.id = un.property_id
    WHERE p.agency_id = ?
  `).get(agencyId) as { total_units: number; occupied_units: number };

  const propCount = Number((db.prepare('SELECT COUNT(*) AS c FROM properties WHERE agency_id = ?').get(agencyId) as { c: number }).c);
  const landlordCount = Number((db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'landlord' AND agency_id = ?").get(agencyId) as { c: number }).c);
  const tenantCount = Number((db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'tenant' AND agency_id = ?").get(agencyId) as { c: number }).c);

  const activeRentRoll = Number((db.prepare(`
    SELECT COALESCE(SUM(l.monthly_rent), 0) AS s
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
  `).get(agencyId) as { s: number }).s);

  const decFinancials = db.prepare(`
    SELECT
      COALESCE(SUM(i.total_amount), 0) AS billed,
      COALESCE(SUM(i.amount_paid), 0) AS collected
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.billing_period = '2026-12' AND p.agency_id = ?
  `).get(agencyId) as { billed: number; collected: number };

  const arrearsTotal = Number((db.prepare(`
    SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS s
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0 AND p.agency_id = ?
  `).get(agencyId) as { s: number }).s);

  const trustRow = db.prepare(`
    SELECT
      COALESCE(SUM(l.deposit_principal), 0) AS principal,
      COALESCE(SUM(l.deposit_interest_accrued), 0) AS interest
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
  `).get(agencyId) as { principal: number; interest: number };

  const decCommission = db.prepare(`
    SELECT
      COALESCE(SUM(ls.management_fee_excl_vat), 0) AS fee_excl_vat,
      COALESCE(SUM(ls.vat_on_fee), 0) AS vat_on_fee,
      COALESCE(SUM(ls.net_payout), 0) AS landlord_net_payout
    FROM landlord_statements ls
    JOIN users ld ON ld.id = ls.landlord_id
    WHERE ls.billing_period = '2026-12' AND ld.agency_id = ?
  `).get(agencyId) as { fee_excl_vat: number; vat_on_fee: number; landlord_net_payout: number };

  // 6-Month Agency Revenue & Rent Roll trend
  const revenueTrend = db.prepare(`
    SELECT
      ls.billing_period AS period,
      ROUND(SUM(ls.gross_collected), 2) AS gross_collected,
      ROUND(SUM(ls.management_fee_excl_vat), 2) AS agency_fee_excl_vat,
      ROUND(SUM(ls.management_fee_excl_vat + ls.vat_on_fee), 2) AS agency_fee_incl_vat,
      ROUND(SUM(ls.net_payout), 2) AS landlord_payouts
    FROM landlord_statements ls
    JOIN users ld ON ld.id = ls.landlord_id
    WHERE ld.agency_id = ?
    GROUP BY ls.billing_period
    ORDER BY ls.billing_period ASC
    LIMIT 6
  `).all(agencyId);

  // Agents Team & Commission Split Performance (only this agency's agents)
  const agentsRaw = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.id_or_reg_number AS ffc_number, u.avatar_initials,
           u.branch, u.agent_split_pct, u.monthly_target, u.ffc_expiry_date,
           (SELECT COUNT(*) FROM properties p WHERE p.assigned_agent_id = u.id) AS property_count,
           (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id) AS unit_count,
           (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND un.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND l.status != 'Ended') AS managed_rent_roll,
           (SELECT COALESCE(SUM(l.monthly_rent * (p.commission_pct / 100.0)), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND l.status != 'Ended') AS gross_monthly_commission,
           (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = u.id AND pv.status = 'Attended') AS showings_completed
    FROM users u
    WHERE u.role = 'agent' AND u.agency_id = ?
    ORDER BY managed_rent_roll DESC, u.name ASC
  `).all(agencyId) as Array<Record<string, unknown>>;

  const agents: Array<Record<string, unknown>> = agentsRaw.map((a) => {
    const grossComm = Math.round(Number(a.gross_monthly_commission || 0) * 100) / 100;
    const splitPct = Number(a.agent_split_pct || 60);
    const agentPayout = Math.round(grossComm * (splitPct / 100) * 100) / 100;
    const agencyRetained = Math.round((grossComm - agentPayout) * 100) / 100;
    const target = Number(a.monthly_target || 10000);
    const targetPct = target > 0 ? Math.min(150, Math.round((grossComm / target) * 100)) : 0;
    return {
      ...a,
      gross_monthly_commission: grossComm,
      agent_payout: agentPayout,
      agency_retained: agencyRetained,
      target_attainment_pct: targetPct,
    };
  });

  const totalAgentPayouts = agents.reduce((s, a) => s + Number(a.agent_payout), 0);
  const totalAgencyRetained = agents.reduce((s, a) => s + Number(a.agency_retained), 0);

  // Properties with assigned agent
  const properties = db.prepare(`
    SELECT p.id, p.name, p.category, p.suburb, p.city, p.province, p.commission_pct, p.assigned_agent_id,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           ag.name AS assigned_agent_name, ag.branch AS assigned_agent_branch,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id) AS total_units,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id AND u.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units u ON u.id = l.unit_id WHERE u.property_id = p.id AND l.status != 'Ended') AS rent_roll
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users ag ON ag.id = p.assigned_agent_id
    WHERE p.agency_id = ?
    ORDER BY p.name ASC
  `).all(agencyId);

  // Trust Ledger (per active lease)
  const trustLedger = db.prepare(`
    SELECT l.id, l.lease_code, l.trust_account_ref, l.deposit_principal, l.deposit_interest_rate,
           l.deposit_interest_accrued, l.start_date, l.end_date, l.status,
           un.unit_number, p.name AS property_name, t.name AS tenant_name, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
    ORDER BY l.deposit_principal DESC
  `).all(agencyId);

  // Compliance & Risk Radar (Expired/Expiring COCs + Expiring Agent FFCs)
  const cocRisks = db.prepare(`
    SELECT c.id, c.cert_type, c.certificate_number, c.expiry_date, c.status, p.name AS property_name, p.city
    FROM compliance_certificates c
    JOIN properties p ON p.id = c.property_id
    WHERE c.status IN ('Expired', 'Expiring Soon') AND p.agency_id = ?
    ORDER BY c.expiry_date ASC
  `).all(agencyId);

  const ffcRisks = agents
    .filter((a) => String(a.ffc_expiry_date || '') <= '2027-01-31')
    .map((a) => ({
      agent_id: a.id,
      agent_name: a.name,
      ffc_number: a.ffc_number,
      ffc_expiry_date: a.ffc_expiry_date,
      branch: a.branch,
    }));

  const leadStats = db.prepare(`
    SELECT
      COUNT(*) AS total_leads,
      SUM(CASE WHEN temperature = 'Hot' THEN 1 ELSE 0 END) AS hot_leads,
      SUM(CASE WHEN temperature = 'Cold' THEN 1 ELSE 0 END) AS cold_leads,
      (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE pv.status = 'Scheduled' AND p.agency_id = ?) AS upcoming_viewings,
      (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE pv.status = 'Attended' AND p.agency_id = ?) AS completed_viewings
    FROM leads
    WHERE agency_id = ?
  `).get(agencyId, agencyId, agencyId);

  res.json({
    settings,
    kpis: {
      totalProperties: propCount,
      totalUnits: unitStats.total_units || 0,
      occupiedUnits: unitStats.occupied_units || 0,
      occupancyRate: unitStats.total_units ? Math.round(((unitStats.occupied_units || 0) / unitStats.total_units) * 100) : 0,
      landlordCount,
      tenantCount,
      activeAgentCount: agents.length,
      activeRentRoll,
      decBilled: decFinancials.billed,
      decCollected: decFinancials.collected,
      collectionRate: decFinancials.billed > 0 ? Math.round((decFinancials.collected / decFinancials.billed) * 100) : 0,
      arrearsTotal,
      trustPrincipal: trustRow.principal,
      trustInterest: trustRow.interest,
      trustTotal: trustRow.principal + trustRow.interest,
      decCommissionExclVat: decCommission.fee_excl_vat,
      decCommissionVat: decCommission.vat_on_fee,
      decCommissionInclVat: decCommission.fee_excl_vat + decCommission.vat_on_fee,
      projectedAgentPayouts: Math.round(totalAgentPayouts * 100) / 100,
      projectedAgencyRetained: Math.round(totalAgencyRetained * 100) / 100,
    },
    revenueTrend,
    agents,
    properties,
    trustLedger,
    cocRisks,
    ffcRisks,
    leadStats,
  });
});

agencyRouter.post('/agents', requireRole('agency'), (req: AuthedRequest, res) => {
  const { name, email, phone, ffc_number, ffc_expiry_date, branch, agent_split_pct, monthly_target } = req.body as Record<string, unknown>;
  if (!name || !email) {
    res.status(400).json({ error: 'Agent name and email are required' });
    return;
  }

  const agencyId = req.currentUser!.agency_id || 1;
  const agencyEntity = req.currentUser!.entity_name || 'PropPulse SA';
  const initials = String(name).trim().split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || 'AG';
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    ) VALUES ('agent', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(name),
    String(email),
    String(phone || ''),
    String(ffc_number || `FFC-2026-${Math.floor(10000 + Math.random() * 89999)}`),
    initials,
    agencyEntity,
    String(branch || req.currentUser!.branch || 'Cape Town'),
    Number(agent_split_pct || 60),
    Number(monthly_target || 10000),
    String(ffc_expiry_date || '2027-12-31'),
    agencyId
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

agencyRouter.put('/agents/:id', requireRole('agency'), (req: AuthedRequest, res) => {
  const agentId = Number(req.params.id);
  const { branch, agent_split_pct, monthly_target, ffc_number, ffc_expiry_date, phone } = req.body as Record<string, unknown>;
  const db = getDb();

  db.prepare(`
    UPDATE users
    SET branch = COALESCE(?, branch),
        agent_split_pct = COALESCE(?, agent_split_pct),
        monthly_target = COALESCE(?, monthly_target),
        id_or_reg_number = COALESCE(?, id_or_reg_number),
        ffc_expiry_date = COALESCE(?, ffc_expiry_date),
        phone = COALESCE(?, phone)
    WHERE id = ? AND role = 'agent'
  `).run(
    branch !== undefined ? String(branch) : null,
    agent_split_pct !== undefined ? Number(agent_split_pct) : null,
    monthly_target !== undefined ? Number(monthly_target) : null,
    ffc_number !== undefined ? String(ffc_number) : null,
    ffc_expiry_date !== undefined ? String(ffc_expiry_date) : null,
    phone !== undefined ? String(phone) : null,
    agentId
  );

  res.json({ ok: true });
});

agencyRouter.put('/properties/:id/assign', requireRole('agency'), (req: AuthedRequest, res) => {
  const propertyId = Number(req.params.id);
  const { assigned_agent_id } = req.body as { assigned_agent_id?: number };
  if (!assigned_agent_id) {
    res.status(400).json({ error: 'assigned_agent_id is required' });
    return;
  }

  const db = getDb();
  db.prepare('UPDATE properties SET assigned_agent_id = ? WHERE id = ?').run(Number(assigned_agent_id), propertyId);
  res.json({ ok: true });
});

agencyRouter.put('/settings', requireRole('agency'), (req: AuthedRequest, res) => {
  const {
    agency_name, trading_as, ppra_ffc_number, ppra_ffc_expiry, vat_number,
    trust_bank_name, trust_account_number, default_commission_pct,
    default_escalation_pct, default_auto_approve_limit, headquarters, principal_email,
  } = req.body as Record<string, unknown>;

  const agencyId = req.currentUser!.agency_id || 1;
  const db = getDb();
  db.prepare(`
    UPDATE agency_settings
    SET agency_name = COALESCE(?, agency_name),
        trading_as = COALESCE(?, trading_as),
        ppra_ffc_number = COALESCE(?, ppra_ffc_number),
        ppra_ffc_expiry = COALESCE(?, ppra_ffc_expiry),
        vat_number = COALESCE(?, vat_number),
        trust_bank_name = COALESCE(?, trust_bank_name),
        trust_account_number = COALESCE(?, trust_account_number),
        default_commission_pct = COALESCE(?, default_commission_pct),
        default_escalation_pct = COALESCE(?, default_escalation_pct),
        default_auto_approve_limit = COALESCE(?, default_auto_approve_limit),
        headquarters = COALESCE(?, headquarters),
        principal_email = COALESCE(?, principal_email),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    agency_name !== undefined ? String(agency_name) : null,
    trading_as !== undefined ? String(trading_as) : null,
    ppra_ffc_number !== undefined ? String(ppra_ffc_number) : null,
    ppra_ffc_expiry !== undefined ? String(ppra_ffc_expiry) : null,
    vat_number !== undefined ? String(vat_number) : null,
    trust_bank_name !== undefined ? String(trust_bank_name) : null,
    trust_account_number !== undefined ? String(trust_account_number) : null,
    default_commission_pct !== undefined ? Number(default_commission_pct) : null,
    default_escalation_pct !== undefined ? Number(default_escalation_pct) : null,
    default_auto_approve_limit !== undefined ? Number(default_auto_approve_limit) : null,
    headquarters !== undefined ? String(headquarters) : null,
    principal_email !== undefined ? String(principal_email) : null,
    agencyId
  );

  res.json({ ok: true });
});

// Agency Principal read-only summary dossier for a specific agent (no impersonation/sign-in needed)
agencyRouter.get('/agents/:id/summary', requireRole('agency'), (req: AuthedRequest, res) => {
  const agentId = Number(req.params.id);
  const db = getDb();

  const agent = db.prepare(`
    SELECT id, name, email, phone, id_or_reg_number AS ffc_number, avatar_initials,
           entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date
    FROM users
    WHERE id = ? AND role = 'agent'
  `).get(agentId) as Record<string, unknown> | undefined;

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  const properties = db.prepare(`
    SELECT p.id, p.name, p.suburb, p.city, p.province, p.commission_pct,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id) AS total_units,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id AND u.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units u ON u.id = l.unit_id WHERE u.property_id = p.id AND l.status != 'Ended') AS rent_roll
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    WHERE p.assigned_agent_id = ?
    ORDER BY p.name ASC
  `).all(agentId) as Array<Record<string, unknown>>;

  const unitTotals = properties.reduce<{ totalUnits: number; occupiedUnits: number; rentRoll: number; grossComm: number }>(
    (acc, p) => {
      acc.totalUnits += Number(p.total_units || 0);
      acc.occupiedUnits += Number(p.occupied_units || 0);
      acc.rentRoll += Number(p.rent_roll || 0);
      acc.grossComm += Number(p.rent_roll || 0) * (Number(p.commission_pct || 8) / 100);
      return acc;
    },
    { totalUnits: 0, occupiedUnits: 0, rentRoll: 0, grossComm: 0 }
  );

  const mtdFin = db.prepare(`
    SELECT COALESCE(SUM(i.total_amount), 0) AS billed,
           COALESCE(SUM(i.amount_paid), 0) AS collected
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE p.assigned_agent_id = ? AND i.billing_period = '2026-12'
  `).get(agentId) as { billed: number; collected: number };

  const arrearsRow = db.prepare(`
    SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS arrears,
           COUNT(*) AS overdue_count
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE p.assigned_agent_id = ? AND i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0
  `).get(agentId) as { arrears: number; overdue_count: number };

  const pipeline = {
    activeLeads: Number((db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.status NOT IN ('Converted', 'Cold / Lost')
        AND (pp.assigned_agent_id = ? OR EXISTS (SELECT 1 FROM property_viewings pv JOIN properties vp ON vp.id = pv.property_id WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?))
    `).get(agentId, agentId) as { c: number }).c),
    hotLeads: Number((db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.temperature = 'Hot' AND ld.status != 'Cold / Lost'
        AND (pp.assigned_agent_id = ? OR EXISTS (SELECT 1 FROM property_viewings pv JOIN properties vp ON vp.id = pv.property_id WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?))
    `).get(agentId, agentId) as { c: number }).c),
    completedViewings: Number((db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Attended'").get(agentId) as { c: number }).c),
    upcomingViewings: Number((db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Scheduled'").get(agentId) as { c: number }).c),
    activeApplications: Number((db.prepare("SELECT COUNT(*) AS c FROM applications a JOIN units u ON u.id = a.unit_id JOIN properties p ON p.id = u.property_id WHERE p.assigned_agent_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')").get(agentId) as { c: number }).c),
    openMaintenance: Number((db.prepare("SELECT COUNT(*) AS c FROM maintenance_tickets mt JOIN units u ON u.id = mt.unit_id JOIN properties p ON p.id = u.property_id WHERE p.assigned_agent_id = ? AND mt.status != 'Completed'").get(agentId) as { c: number }).c),
  };

  const recentViewings = db.prepare(`
    SELECT pv.id, pv.viewing_date, pv.status, pv.interest_level, pv.feedback,
           COALESCE(ld.full_name, pv.prospect_name) AS prospect_name,
           p.name AS property_name, un.unit_number
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE p.assigned_agent_id = ?
    ORDER BY pv.viewing_date DESC
    LIMIT 5
  `).all(agentId);

  const recentWorkLogs = db.prepare(`
    SELECT w.id, w.work_type, w.title, w.outcome, w.hours_spent, w.work_date, w.featured,
           p.name AS property_name
    FROM agent_work_logs w
    LEFT JOIN properties p ON p.id = w.property_id
    WHERE w.agent_id = ? OR p.assigned_agent_id = ?
    ORDER BY w.work_date DESC, w.id DESC
    LIMIT 5
  `).all(agentId, agentId);

  const splitPct = Number(agent.agent_split_pct || 60);
  const target = Number(agent.monthly_target || 10000);
  const grossComm = Math.round(unitTotals.grossComm * 100) / 100;
  const agentPayout = Math.round(grossComm * (splitPct / 100) * 100) / 100;
  const agencyRetained = Math.round((grossComm - agentPayout) * 100) / 100;

  res.json({
    agent,
    kpis: {
      propertyCount: properties.length,
      totalUnits: unitTotals.totalUnits,
      occupiedUnits: unitTotals.occupiedUnits,
      occupancyRate: unitTotals.totalUnits > 0 ? Math.round((unitTotals.occupiedUnits / unitTotals.totalUnits) * 100) : 0,
      managedRentRoll: Math.round(unitTotals.rentRoll * 100) / 100,
      decBilled: Math.round(mtdFin.billed * 100) / 100,
      decCollected: Math.round(mtdFin.collected * 100) / 100,
      collectionRate: mtdFin.billed > 0 ? Math.round((mtdFin.collected / mtdFin.billed) * 100) : 0,
      arrearsTotal: Math.round(arrearsRow.arrears * 100) / 100,
      overdueCount: arrearsRow.overdue_count,
      grossMonthlyCommission: grossComm,
      agentPayout,
      agencyRetained,
      targetAttainmentPct: target > 0 ? Math.round((grossComm / target) * 100) : 0,
    },
    pipeline,
    properties,
    recentViewings,
    recentWorkLogs,
  });
});

// ============================================================================
// PRINCIPAL-ONLY AGENT INVITATIONS (EMAIL & SIGN-UP LINK)
// ============================================================================

agencyRouter.get('/invitations', requireRole('agency'), (req: AuthedRequest, res) => {
  const agencyId = req.currentUser!.agency_id || 1;
  const db = getDb();

  const invitations = db.prepare(`
    SELECT ai.*, s.trading_as
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.agency_id = ?
    ORDER BY ai.created_at DESC, ai.id DESC
  `).all(agencyId);

  res.json({ invitations });
});

agencyRouter.post('/invitations', requireRole('agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const agencyId = user.agency_id || 1;
  const { agent_name, agent_email, branch, agent_split_pct, monthly_target } = req.body as {
    agent_name?: string;
    agent_email?: string;
    branch?: string;
    agent_split_pct?: number | string;
    monthly_target?: number | string;
  };

  if (!agent_name?.trim() || !agent_email?.trim()) {
    res.status(400).json({ error: 'Agent full name and email address are required' });
    return;
  }

  const cleanEmail = agent_email.trim().toLowerCase();
  const db = getDb();

  const existingUser = db.prepare('SELECT id, name FROM users WHERE LOWER(email) = ?').get(cleanEmail) as { id: number; name: string } | undefined;
  if (existingUser) {
    res.status(409).json({ error: `An account with ${cleanEmail} already exists (${existingUser.name}).` });
    return;
  }

  const agency = db.prepare('SELECT trading_as, headquarters FROM agency_settings WHERE id = ?').get(agencyId) as { trading_as?: string; headquarters?: string } | undefined;
  const agencyName = agency?.trading_as || user.entity_name || 'PropPulse SA';
  const token = crypto.randomBytes(10).toString('hex');

  const result = db.prepare(`
    INSERT INTO agent_invitations (
      token, agency_id, invited_by_user_id, invited_by_name, agent_name, agent_email,
      branch, agent_split_pct, monthly_target, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `).run(
    token,
    agencyId,
    user.id,
    user.name,
    agent_name.trim(),
    cleanEmail,
    String(branch || user.branch || 'Main Branch').trim(),
    Number(agent_split_pct || 60),
    Number(monthly_target || 15000)
  );

  const invitation = db.prepare('SELECT * FROM agent_invitations WHERE id = ?').get(Number(result.lastInsertRowid));
  logAgencyActivity(
    agencyId,
    user,
    'Team & Invites',
    `Invited New Agent: ${agent_name.trim()}`,
    `Sent sign-up invitation to ${cleanEmail} (${String(branch || user.branch || 'Main Branch')} Branch, ${Number(agent_split_pct || 60)}% split).`
  );
  res.status(201).json({
    invitation,
    agencyName,
    invitePath: `/?agentInvite=${token}`,
  });
});

agencyRouter.delete('/invitations/:id', requireRole('agency'), (req: AuthedRequest, res) => {
  const agencyId = req.currentUser!.agency_id || 1;
  const id = Number(req.params.id);
  const db = getDb();

  db.prepare(`
    UPDATE agent_invitations
    SET status = 'Revoked'
    WHERE id = ? AND agency_id = ? AND status = 'Pending'
  `).run(id, agencyId);

  res.json({ ok: true });
});

// Agency Activity & Audit Feed (strictly scoped to user.agency_id)
agencyRouter.get('/activity', requireRole('agency'), (req: AuthedRequest, res) => {
  const agencyId = req.currentUser!.agency_id || 1;
  const db = getDb();

  const logs = db.prepare(`
    SELECT * FROM activity_logs
    WHERE agency_id = ?
    ORDER BY created_at DESC, id DESC
    LIMIT 30
  `).all(agencyId);

  res.json({ logs });
});
