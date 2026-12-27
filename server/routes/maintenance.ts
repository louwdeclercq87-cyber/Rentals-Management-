import { Router } from 'express';
import { getDb, logAgencyActivity } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const maintenanceRouter = Router();

maintenanceRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let where = '';
  const params: Array<number> = [];
  if (user.role === 'agency') {
    where = 'WHERE p.agency_id = ?';
    params.push(user.agency_id || 1);
  } else if (user.role === 'agent') {
    where = 'WHERE p.assigned_agent_id = ?';
    params.push(user.id);
  } else if (user.role === 'landlord') {
    where = 'WHERE p.landlord_id = ?';
    params.push(user.id);
  } else if (user.role === 'tenant') {
    where = 'WHERE mt.tenant_id = ?';
    params.push(user.id);
  }

  const sql = `
    SELECT mt.*,
           un.unit_number, p.id AS property_id, p.name AS property_name, p.landlord_id,
           ld.name AS landlord_name, ld.maintenance_auto_approve_limit,
           t.name AS tenant_name, t.phone AS tenant_phone,
           c.company_name AS contractor_name, c.contact_person AS contractor_contact, c.phone AS contractor_phone, c.trade AS contractor_trade
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users t ON t.id = mt.tenant_id
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    ${where}
    ORDER BY
      CASE mt.status
        WHEN 'Pending Landlord Approval' THEN 1
        WHEN 'Reported' THEN 2
        WHEN 'Awaiting Quote' THEN 3
        WHEN 'Approved & Scheduled' THEN 4
        WHEN 'In Progress' THEN 5
        ELSE 6
      END,
      mt.created_at DESC
  `;

  const ticketsRaw = (params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all()) as Array<Record<string, unknown>>;
  const quoteStmt = db.prepare('SELECT * FROM maintenance_quotes WHERE ticket_id = ? ORDER BY amount ASC, id ASC');
  const tickets = ticketsRaw.map((t) => ({
    ...t,
    quotes: quoteStmt.all(Number(t.id)),
  }));
  const contractors = db.prepare('SELECT * FROM contractors WHERE COALESCE(agency_id, 1) = ? ORDER BY rating DESC, company_name ASC').all(user.agency_id || 1);

  res.json({ tickets, contractors });
});

maintenanceRouter.post('/', requireRole('agent', 'tenant'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { unit_id, title, description, category, priority, access_instructions } = req.body as Record<string, unknown>;

  if (!title || !description) {
    res.status(400).json({ error: 'Title and description are required' });
    return;
  }

  const db = getDb();
  let resolvedUnitId = unit_id ? Number(unit_id) : 0;
  let tenantId: number | null = null;

  if (user.role === 'tenant') {
    tenantId = user.id;
    const lease = db.prepare("SELECT unit_id FROM leases WHERE tenant_id = ? AND status != 'Ended' LIMIT 1").get(user.id) as { unit_id: number } | undefined;
    if (!lease) {
      res.status(400).json({ error: 'No active lease unit found for tenant' });
      return;
    }
    resolvedUnitId = lease.unit_id;
  } else if (resolvedUnitId) {
    const activeLease = db.prepare("SELECT tenant_id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(resolvedUnitId) as { tenant_id: number } | undefined;
    tenantId = activeLease ? activeLease.tenant_id : null;
  }

  if (!resolvedUnitId) {
    res.status(400).json({ error: 'Unit is required' });
    return;
  }

  const code = `MNT-2026-${Math.floor(200 + Math.random() * 799)}`;
  const result = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, title, description, category, priority,
      status, access_instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Reported', ?)
  `).run(
    code,
    resolvedUnitId,
    tenantId,
    String(title),
    String(description),
    String(category || 'General Maintenance'),
    String(priority || 'Medium'),
    String(access_instructions || '')
  );

  res.status(201).json({ id: Number(result.lastInsertRowid), ticket_code: code });
});

maintenanceRouter.put('/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const ticketId = Number(req.params.id);
  const {
    contractor_id, status, quoted_amount, quote_description,
    final_cost, cost_responsibility, scheduled_date, request_landlord_approval,
  } = req.body as Record<string, unknown>;

  const db = getDb();
  const ticket = db.prepare(`
    SELECT mt.*, ld.maintenance_auto_approve_limit
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    WHERE mt.id = ?
  `).get(ticketId) as Record<string, unknown> | undefined;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  const nextQuote = quoted_amount !== undefined && quoted_amount !== '' ? Number(quoted_amount) : (ticket.quoted_amount !== null ? Number(ticket.quoted_amount) : null);
  const limit = Number(ticket.maintenance_auto_approve_limit || 2500);

  let nextStatus = status ? String(status) : String(ticket.status);
  let approvalStatus = String(ticket.landlord_approval_status);

  if (request_landlord_approval || (nextQuote !== null && nextQuote > limit && approvalStatus !== 'Approved' && nextStatus !== 'Completed')) {
    nextStatus = 'Pending Landlord Approval';
    approvalStatus = 'Pending';
  }

  const completedAt = nextStatus === 'Completed' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : String(ticket.completed_at || '');

  db.prepare(`
    UPDATE maintenance_tickets
    SET contractor_id = COALESCE(?, contractor_id),
        status = ?,
        quoted_amount = ?,
        quote_description = COALESCE(?, quote_description),
        landlord_approval_status = ?,
        final_cost = COALESCE(?, final_cost),
        cost_responsibility = COALESCE(?, cost_responsibility),
        scheduled_date = COALESCE(?, scheduled_date),
        completed_at = ?
    WHERE id = ?
  `).run(
    contractor_id !== undefined && contractor_id !== '' ? Number(contractor_id) : null,
    nextStatus,
    nextQuote,
    quote_description !== undefined ? String(quote_description) : null,
    approvalStatus,
    final_cost !== undefined && final_cost !== '' ? Number(final_cost) : null,
    cost_responsibility !== undefined ? String(cost_responsibility) : null,
    scheduled_date !== undefined ? String(scheduled_date) : null,
    completedAt,
    ticketId
  );

  res.json({ ok: true, status: nextStatus, landlord_approval_status: approvalStatus });
});

maintenanceRouter.post('/:id/landlord-decision', requireRole('landlord', 'agent'), (req: AuthedRequest, res) => {
  const ticketId = Number(req.params.id);
  const { decision, landlord_notes } = req.body as { decision?: 'Approved' | 'Declined'; landlord_notes?: string };
  if (decision !== 'Approved' && decision !== 'Declined') {
    res.status(400).json({ error: 'Decision must be Approved or Declined' });
    return;
  }

  const db = getDb();
  const ticket = db.prepare(`
    SELECT mt.id, p.landlord_id
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE mt.id = ?
  `).get(ticketId) as { id: number; landlord_id: number } | undefined;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }
  if (req.currentUser!.role === 'landlord' && Number(ticket.landlord_id) !== req.currentUser!.id) {
    res.status(403).json({ error: 'Cannot decide maintenance for another landlord\'s property' });
    return;
  }

  const nextStatus = decision === 'Approved' ? 'Approved & Scheduled' : 'Awaiting Quote';
  db.prepare(`
    UPDATE maintenance_tickets
    SET landlord_approval_status = ?,
        landlord_notes = ?,
        status = ?
    WHERE id = ?
  `).run(decision, landlord_notes || (decision === 'Approved' ? 'Approved via Landlord Portal.' : 'Please obtain an alternative quote.'), nextStatus, ticketId);

  res.json({ ok: true, status: nextStatus, landlord_approval_status: decision });
});

maintenanceRouter.post('/contractors', requireRole('agent'), (req: AuthedRequest, res) => {
  const { company_name, contact_person, trade, phone, email, callout_fee } = req.body as Record<string, unknown>;
  if (!company_name || !trade || !phone) {
    res.status(400).json({ error: 'Company name, trade, and phone are required' });
    return;
  }
  const db = getDb();
  const agencyId = req.currentUser!.agency_id || 1;
  const result = db.prepare(`
    INSERT INTO contractors (agency_id, company_name, contact_person, trade, phone, email, callout_fee, rating, verified_insured)
    VALUES (?, ?, ?, ?, ?, ?, ?, 4.8, 1)
  `).run(
    agencyId,
    String(company_name),
    String(contact_person || ''),
    String(trade),
    String(phone),
    String(email || ''),
    Number(callout_fee || 550)
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// Multi-Quote Comparison: Add a competing contractor quote to a work order
maintenanceRouter.post('/:id/quotes', requireRole('agent'), (req: AuthedRequest, res) => {
  const ticketId = Number(req.params.id);
  const { contractor_id, contractor_name, amount, lead_time_days, scope_notes } = req.body as Record<string, unknown>;
  if (!amount || Number(amount) <= 0) {
    res.status(400).json({ error: 'A valid quote amount (ZAR) is required' });
    return;
  }

  const db = getDb();
  let resolvedName = String(contractor_name || '').trim();
  const cid = contractor_id ? Number(contractor_id) : null;
  if (cid && !resolvedName) {
    const cRow = db.prepare('SELECT company_name FROM contractors WHERE id = ?').get(cid) as { company_name: string } | undefined;
    resolvedName = cRow?.company_name || 'Contractor';
  }
  if (!resolvedName) resolvedName = 'External Contractor';

  const result = db.prepare(`
    INSERT INTO maintenance_quotes (ticket_id, contractor_id, contractor_name, amount, lead_time_days, scope_notes, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Pending')
  `).run(ticketId, cid, resolvedName, Number(amount), Number(lead_time_days || 2), String(scope_notes || '').trim());

  db.prepare("UPDATE maintenance_tickets SET status = CASE WHEN status = 'Reported' THEN 'Awaiting Quote' ELSE status END WHERE id = ?").run(ticketId);

  const quote = db.prepare('SELECT * FROM maintenance_quotes WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ quote });
});

// Accept a competing quote -> assigns contractor, sets quoted_amount, and auto-checks landlord mandate limit
maintenanceRouter.post('/:id/quotes/:quoteId/accept', requireRole('agent'), (req: AuthedRequest, res) => {
  const ticketId = Number(req.params.id);
  const quoteId = Number(req.params.quoteId);
  const user = req.currentUser!;
  const db = getDb();

  const quote = db.prepare('SELECT * FROM maintenance_quotes WHERE id = ? AND ticket_id = ?').get(quoteId, ticketId) as Record<string, unknown> | undefined;
  const ticket = db.prepare(`
    SELECT mt.*, ld.maintenance_auto_approve_limit
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    WHERE mt.id = ?
  `).get(ticketId) as Record<string, unknown> | undefined;

  if (!quote || !ticket) {
    res.status(404).json({ error: 'Work order or quote not found' });
    return;
  }

  db.prepare("UPDATE maintenance_quotes SET status = CASE WHEN id = ? THEN 'Accepted' ELSE 'Declined' END WHERE ticket_id = ?").run(quoteId, ticketId);

  const amount = Number(quote.amount);
  const limit = Number(ticket.maintenance_auto_approve_limit || 2500);
  const needsLandlord = amount > limit;
  const nextStatus = needsLandlord ? 'Pending Landlord Approval' : 'Approved & Scheduled';
  const nextApproval = needsLandlord ? 'Pending' : 'Not Required';

  db.prepare(`
    UPDATE maintenance_tickets
    SET contractor_id = COALESCE(?, contractor_id),
        quoted_amount = ?,
        quote_description = ?,
        status = ?,
        landlord_approval_status = ?
    WHERE id = ?
  `).run(
    quote.contractor_id ? Number(quote.contractor_id) : null,
    amount,
    String(quote.scope_notes || `Accepted quote from ${String(quote.contractor_name)} (${Number(quote.lead_time_days || 2)}d lead time).`),
    nextStatus,
    nextApproval,
    ticketId
  );

  logAgencyActivity(
    user.agency_id || 1,
    user,
    'Maintenance',
    `Accepted Quote for ${String(ticket.ticket_code)} (${String(quote.contractor_name)})`,
    `R ${amount.toFixed(2)} — ${needsLandlord ? 'Routed to Landlord for mandate approval.' : 'Auto-approved within owner mandate.'}`
  );

  res.json({ ok: true, status: nextStatus, landlord_approval_status: nextApproval, needsLandlord });
});
