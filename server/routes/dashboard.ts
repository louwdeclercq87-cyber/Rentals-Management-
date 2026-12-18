import { Router } from 'express';
import { getDb } from '../db.ts';
import type { AuthedRequest } from '../middleware.ts';

export const dashboardRouter = Router();

dashboardRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  if (user.role === 'agent') {
    const assignedProps = db.prepare('SELECT id, name, suburb, city FROM properties WHERE assigned_agent_id = ? ORDER BY name ASC').all(user.id) as Array<{ id: number; name: string; suburb: string; city: string }>;
    const totalProperties = assignedProps.length;
    const unitStats = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied,
        SUM(CASE WHEN un.status = 'Vacant' THEN 1 ELSE 0 END) AS vacant,
        SUM(CASE WHEN un.status = 'Under Application' THEN 1 ELSE 0 END) AS under_application,
        SUM(CASE WHEN un.status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance
      FROM units un
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
    `).get(user.id) as Record<string, number>;

    const currentPeriod = '2026-12';
    const mtdRow = db.prepare(`
      SELECT
        COALESCE(SUM(i.total_amount), 0) AS billed,
        COALESCE(SUM(i.amount_paid), 0) AS collected
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.billing_period = ?
    `).get(user.id, currentPeriod) as { billed: number; collected: number };

    const arrearsRow = db.prepare(`
      SELECT
        COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS total_arrears,
        COUNT(*) AS overdue_accounts
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0
    `).get(user.id) as { total_arrears: number; overdue_accounts: number };

    const trustRow = db.prepare(`
      SELECT
        COALESCE(SUM(l.deposit_principal), 0) AS principal,
        COALESCE(SUM(l.deposit_interest_accrued), 0) AS interest
      FROM leases l
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
    `).get(user.id) as { principal: number; interest: number };

    const commRow = db.prepare(`
      SELECT COALESCE(SUM(i.amount_paid * (p.commission_pct / 100.0) * 1.15), 0) AS comm
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.billing_period = ?
    `).get(user.id, currentPeriod) as { comm: number };

    const monthlySeries = db.prepare(`
      SELECT
        i.billing_period AS period,
        ROUND(SUM(i.total_amount), 2) AS billed,
        ROUND(SUM(i.amount_paid), 2) AS collected,
        ROUND(SUM(i.amount_paid * (1.0 - (p.commission_pct / 100.0) * 1.15)), 2) AS disbursed
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
      GROUP BY i.billing_period
      ORDER BY i.billing_period ASC
      LIMIT 6
    `).all(user.id);

    const portfolioMix = db.prepare(`
      SELECT un.unit_type, COUNT(*) AS count, SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied
      FROM units un
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
      GROUP BY un.unit_type
      ORDER BY count DESC
    `).all(user.id);

    // Urgent action queue (strictly for this agent's assigned properties)
    const urgentActions: Array<{
      id: string;
      severity: 'critical' | 'warning' | 'info';
      category: string;
      title: string;
      subtitle: string;
      targetView: string;
    }> = [];

    const overdueInvoices = db.prepare(`
      SELECT i.invoice_number, i.billing_period, (i.total_amount - i.amount_paid) AS balance, u.name AS tenant_name, un.unit_number, p.name AS property_name
      FROM invoices i
      JOIN users u ON u.id = i.tenant_id
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.status = 'Overdue' AND (i.total_amount - i.amount_paid) > 0
      ORDER BY i.due_date ASC
      LIMIT 4
    `).all(user.id) as Array<Record<string, unknown>>;

    for (const inv of overdueInvoices) {
      urgentActions.push({
        id: `inv-${inv.invoice_number}`,
        severity: 'critical',
        category: 'Arrears',
        title: `${inv.tenant_name} (${inv.unit_number}, ${inv.property_name})`,
        subtitle: `R ${Number(inv.balance).toLocaleString('en-ZA', { minimumFractionDigits: 2 })} overdue on ${inv.invoice_number}`,
        targetView: 'financials',
      });
    }

    const expiringLeases = db.prepare(`
      SELECT l.lease_code, l.end_date, l.status, u.name AS tenant_name, un.unit_number, p.name AS property_name
      FROM leases l
      JOIN users u ON u.id = l.tenant_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND l.status IN ('Expiring Soon', 'Renewal Offered')
      ORDER BY l.end_date ASC
    `).all(user.id) as Array<Record<string, unknown>>;

    for (const ls of expiringLeases) {
      urgentActions.push({
        id: `lease-${ls.lease_code}`,
        severity: 'warning',
        category: 'CPA Lease Window',
        title: `${ls.unit_number} ${ls.property_name} — ${ls.tenant_name}`,
        subtitle: `${ls.status} • Ends ${ls.end_date}`,
        targetView: 'leases',
      });
    }

    const pendingTickets = db.prepare(`
      SELECT mt.ticket_code, mt.title, mt.status, mt.priority, un.unit_number, p.name AS property_name
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
      ORDER BY mt.created_at DESC
    `).all(user.id) as Array<Record<string, unknown>>;

    for (const tk of pendingTickets) {
      urgentActions.push({
        id: `mnt-${tk.ticket_code}`,
        severity: tk.priority === 'Emergency' || tk.priority === 'High' ? 'warning' : 'info',
        category: 'Maintenance',
        title: `${tk.ticket_code}: ${tk.title}`,
        subtitle: `${tk.unit_number}, ${tk.property_name} • ${tk.status}`,
        targetView: 'maintenance',
      });
    }

    const activeApps = db.prepare(`
      SELECT a.id, a.applicant_name, a.stage, un.unit_number, p.name AS property_name
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND a.stage IN ('FICA & Credit Vetting', 'Landlord Review', 'Approved')
    `).all(user.id) as Array<Record<string, unknown>>;

    for (const ap of activeApps) {
      urgentActions.push({
        id: `app-${ap.id}`,
        severity: 'info',
        category: 'Application',
        title: `${ap.applicant_name} — ${ap.unit_number} ${ap.property_name}`,
        subtitle: `Pipeline Stage: ${ap.stage}`,
        targetView: 'applications',
      });
    }

    res.json({
      role: 'agent',
      agentPortfolio: {
        agentName: user.name,
        branch: user.branch || 'Cape Town',
        entityName: user.entity_name || 'PropPulse SA',
        properties: assignedProps,
      },
      kpis: {
        totalProperties,
        totalUnits: unitStats.total || 0,
        occupiedUnits: unitStats.occupied || 0,
        vacantUnits: (unitStats.vacant || 0) + (unitStats.under_application || 0) + (unitStats.maintenance || 0),
        occupancyRate: unitStats.total ? Math.round(((unitStats.occupied || 0) / unitStats.total) * 100) : 0,
        monthlyRentBilled: mtdRow.billed,
        monthlyRentCollected: mtdRow.collected,
        collectionRate: mtdRow.billed > 0 ? Math.round((mtdRow.collected / mtdRow.billed) * 100) : 0,
        totalArrears: arrearsRow.total_arrears,
        overdueAccounts: arrearsRow.overdue_accounts,
        trustDepositsPrincipal: trustRow.principal,
        trustDepositsInterest: trustRow.interest,
        commissionMtd: Math.round(commRow.comm * 100) / 100,
      },
      monthlySeries,
      portfolioMix,
      urgentActions,
    });
    return;
  }

  if (user.role === 'landlord') {
    const unitStats = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN u.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied
      FROM units u
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ?
    `).get(user.id) as { total: number; occupied: number };

    const latestStmt = db.prepare(`
      SELECT * FROM landlord_statements
      WHERE landlord_id = ?
      ORDER BY billing_period DESC
      LIMIT 1
    `).get(user.id) as Record<string, unknown> | undefined;

    const trustRow = db.prepare(`
      SELECT COALESCE(SUM(deposit_principal + deposit_interest_accrued), 0) AS total_trust
      FROM leases WHERE landlord_id = ? AND status != 'Ended'
    `).get(user.id) as { total_trust: number };

    const pendingQuotes = db.prepare(`
      SELECT mt.*, un.unit_number, p.name AS property_name, c.company_name AS contractor_name
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      LEFT JOIN contractors c ON c.id = mt.contractor_id
      WHERE p.landlord_id = ? AND mt.landlord_approval_status = 'Pending'
    `).all();

    const reviewApplicants = db.prepare(`
      SELECT a.*, un.unit_number, un.market_rent, p.name AS property_name
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.landlord_id = ? AND a.stage = 'Landlord Review'
    `).all();

    const statementHistory = db.prepare(`
      SELECT billing_period AS period, gross_collected AS gross, net_payout AS net,
             (management_fee_excl_vat + vat_on_fee) AS fees, maintenance_deductions AS maintenance, status
      FROM landlord_statements
      WHERE landlord_id = ?
      ORDER BY billing_period ASC
      LIMIT 6
    `).all(user.id);

    const unitsOverview = db.prepare(`
      SELECT u.id, u.unit_number, u.unit_type, u.market_rent, u.status, p.name AS property_name,
             l.monthly_rent, l.end_date, l.status AS lease_status, t.name AS tenant_name
      FROM units u
      JOIN properties p ON p.id = u.property_id
      LEFT JOIN leases l ON l.unit_id = u.id AND l.status != 'Ended'
      LEFT JOIN users t ON t.id = l.tenant_id
      WHERE p.landlord_id = ?
      ORDER BY p.name, u.unit_number
    `).all(user.id);

    res.json({
      role: 'landlord',
      kpis: {
        totalUnits: unitStats.total || 0,
        occupiedUnits: unitStats.occupied || 0,
        occupancyRate: unitStats.total ? Math.round(((unitStats.occupied || 0) / unitStats.total) * 100) : 0,
        grossCollectedMtd: Number(latestStmt?.gross_collected || 0),
        netPayoutMtd: Number(latestStmt?.net_payout || 0),
        latestPeriod: String(latestStmt?.billing_period || '2026-12'),
        latestStatus: String(latestStmt?.status || 'Pending Payout'),
        trustDepositsHeld: trustRow.total_trust,
        pendingApprovals: pendingQuotes.length + reviewApplicants.length,
      },
      pendingQuotes,
      reviewApplicants,
      statementHistory,
      unitsOverview,
    });
    return;
  }

  // Tenant dashboard
  const activeLease = db.prepare(`
    SELECT l.*, un.unit_number, un.unit_type, un.bedrooms, un.bathrooms, un.size_sqm,
           p.id AS property_id, p.name AS property_name, p.street_address, p.suburb, p.city,
           p.access_notes, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.tenant_id = ? AND l.status != 'Ended'
    ORDER BY l.id DESC
    LIMIT 1
  `).get(user.id) as Record<string, unknown> | undefined;

  const balanceRow = db.prepare(`
    SELECT
      COALESCE(SUM(total_amount - amount_paid), 0) AS balance_due,
      MIN(CASE WHEN (total_amount - amount_paid) > 0 THEN due_date END) AS next_due_date
    FROM invoices WHERE tenant_id = ?
  `).get(user.id) as { balance_due: number; next_due_date: string | null };

  const openTickets = db.prepare(`
    SELECT mt.*, c.company_name AS contractor_name
    FROM maintenance_tickets mt
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    WHERE mt.tenant_id = ? AND mt.status != 'Completed'
    ORDER BY mt.created_at DESC
  `).all(user.id);

  const pendingInspections = db.prepare(`
    SELECT i.*
    FROM inspections i
    JOIN leases l ON l.id = i.lease_id
    WHERE l.tenant_id = ? AND i.status = 'Awaiting Tenant Sign-Off' AND i.tenant_signed = 0
  `).all(user.id);

  const announcements = db.prepare(`
    SELECT a.*, p.name AS property_name
    FROM announcements a
    LEFT JOIN properties p ON p.id = a.property_id
    WHERE a.audience IN ('All', 'Tenants')
      AND (a.property_id IS NULL OR a.property_id = ?)
    ORDER BY a.created_at DESC
    LIMIT 5
  `).all(activeLease ? Number(activeLease.property_id) : -1);

  const agent = db.prepare("SELECT name, email, phone, entity_name FROM users WHERE role = 'agent' LIMIT 1").get();

  res.json({
    role: 'tenant',
    activeLease: activeLease || null,
    balanceDue: balanceRow.balance_due,
    nextDueDate: balanceRow.next_due_date,
    openTickets,
    pendingInspections,
    announcements,
    agent,
  });
});
