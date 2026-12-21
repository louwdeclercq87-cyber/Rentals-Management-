import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const propertiesRouter = Router();

propertiesRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let properties: Array<Record<string, unknown>> = [];
  if (user.role === 'agency') {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      ORDER BY p.name ASC
    `).all();
  } else if (user.role === 'agent') {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      WHERE p.assigned_agent_id = ?
      ORDER BY p.name ASC
    `).all(user.id);
  } else if (user.role === 'landlord') {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      WHERE p.landlord_id = ?
      ORDER BY p.name ASC
    `).all(user.id);
  } else {
    properties = db.prepare(`
      SELECT DISTINCT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      JOIN units un ON un.property_id = p.id
      JOIN leases l ON l.unit_id = un.id
      WHERE l.tenant_id = ?
    `).all(user.id);
  }

  const unitsStmt = db.prepare(`
    SELECT un.*,
      l.id AS active_lease_id, l.lease_code, l.monthly_rent AS lease_rent, l.end_date AS lease_end_date,
      l.status AS lease_status, t.name AS tenant_name, t.email AS tenant_email
    FROM units un
    LEFT JOIN leases l ON l.unit_id = un.id AND l.status != 'Ended'
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY un.unit_number ASC
  `);

  const cocStmt = db.prepare(`
    SELECT c.*, un.unit_number
    FROM compliance_certificates c
    LEFT JOIN units un ON un.id = c.unit_id
    WHERE c.property_id = ?
    ORDER BY c.expiry_date ASC
  `);

  const enriched = properties.map((prop) => ({
    ...prop,
    units: unitsStmt.all(Number(prop.id)),
    compliance: cocStmt.all(Number(prop.id)),
  }));

  res.json({ properties: enriched });
});

// Comprehensive 360° Property Management Dossier
propertiesRouter.get('/:id/360', requireRole('agent'), (req: AuthedRequest, res) => {
  const propId = Number(req.params.id);
  const user = req.currentUser!;
  const db = getDb();

  const property = db.prepare(`
    SELECT p.*,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity, ld.email AS landlord_email,
           ld.phone AS landlord_phone, ld.bank_name AS landlord_bank, ld.bank_account_masked AS landlord_account,
           ld.maintenance_auto_approve_limit AS landlord_auto_approve_limit,
           ag.name AS assigned_agent_name, ag.branch AS assigned_agent_branch, ag.email AS assigned_agent_email
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users ag ON ag.id = p.assigned_agent_id
    WHERE p.id = ?
  `).get(propId) as Record<string, unknown> | undefined;

  if (!property) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  if (user.role === 'agent' && Number(property.assigned_agent_id) !== user.id) {
    res.status(403).json({ error: 'You do not manage this property' });
    return;
  }

  const units = db.prepare(`
    SELECT un.*,
           l.id AS active_lease_id, l.lease_code, l.monthly_rent AS lease_rent,
           l.start_date AS lease_start_date, l.end_date AS lease_end_date, l.status AS lease_status,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
    FROM units un
    LEFT JOIN leases l ON l.unit_id = un.id AND l.status != 'Ended'
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY un.unit_number ASC
  `).all(propId) as Array<Record<string, unknown>>;

  const leases = db.prepare(`
    SELECT l.*, un.unit_number, un.unit_type,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY CASE WHEN l.status != 'Ended' THEN 1 ELSE 2 END, l.end_date ASC
  `).all(propId) as Array<Record<string, unknown>>;

  const invoices = db.prepare(`
    SELECT i.*, l.lease_code, un.unit_number, t.name AS tenant_name
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN users t ON t.id = i.tenant_id
    WHERE un.property_id = ?
    ORDER BY i.billing_period DESC, i.id DESC
    LIMIT 25
  `).all(propId) as Array<Record<string, unknown>>;

  const maintenance = db.prepare(`
    SELECT mt.*, un.unit_number, t.name AS tenant_name,
           c.company_name AS contractor_name, c.trade AS contractor_trade
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    LEFT JOIN users t ON t.id = mt.tenant_id
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    WHERE un.property_id = ?
    ORDER BY CASE WHEN mt.status != 'Completed' THEN 1 ELSE 2 END, mt.created_at DESC
  `).all(propId) as Array<Record<string, unknown>>;

  const inspections = db.prepare(`
    SELECT i.*, un.unit_number, l.lease_code, t.name AS tenant_name
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    LEFT JOIN leases l ON l.id = i.lease_id
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY i.scheduled_date DESC, i.id DESC
  `).all(propId) as Array<Record<string, unknown>>;

  const applications = db.prepare(`
    SELECT a.*, un.unit_number, un.market_rent
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    WHERE un.property_id = ?
    ORDER BY a.created_at DESC
  `).all(propId) as Array<Record<string, unknown>>;

  const viewings = db.prepare(`
    SELECT pv.*, un.unit_number,
           COALESCE(ld.full_name, pv.prospect_name) AS prospect_name,
           COALESCE(ld.phone, pv.prospect_phone) AS prospect_phone
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE pv.property_id = ?
    ORDER BY pv.viewing_date DESC
    LIMIT 20
  `).all(propId) as Array<Record<string, unknown>>;

  const shareLinks = db.prepare(`
    SELECT sl.*, un.unit_number
    FROM property_share_links sl
    LEFT JOIN units un ON un.id = sl.unit_id
    WHERE sl.property_id = ?
    ORDER BY sl.created_at DESC
  `).all(propId) as Array<Record<string, unknown>>;

  const workLogs = db.prepare(`
    SELECT w.*, un.unit_number
    FROM agent_work_logs w
    LEFT JOIN units un ON un.id = w.unit_id
    WHERE w.property_id = ?
    ORDER BY w.work_date DESC, w.id DESC
  `).all(propId) as Array<Record<string, unknown>>;

  const documents = db.prepare(`
    SELECT d.*, l.lease_code
    FROM documents d
    LEFT JOIN leases l ON l.id = d.lease_id
    WHERE d.property_id = ?
    ORDER BY d.uploaded_at DESC
  `).all(propId) as Array<Record<string, unknown>>;

  // KPI calculations
  const totalUnits = units.length;
  const occupiedUnits = units.filter((u) => u.status === 'Occupied').length;
  const vacantUnits = totalUnits - occupiedUnits;
  const activeLeases = leases.filter((l) => l.status !== 'Ended');
  const monthlyRentRoll = Math.round(activeLeases.reduce((s, l) => s + Number(l.monthly_rent || 0), 0) * 100) / 100;
  const potentialMarketRent = Math.round(units.reduce((s, u) => s + Number(u.market_rent || 0), 0) * 100) / 100;
  const decInvoices = invoices.filter((i) => String(i.billing_period) === '2026-12');
  const decBilled = Math.round(decInvoices.reduce((s, i) => s + Number(i.total_amount || 0), 0) * 100) / 100;
  const decCollected = Math.round(decInvoices.reduce((s, i) => s + Number(i.amount_paid || 0), 0) * 100) / 100;
  const totalArrears = Math.round(
    invoices
      .filter((i) => (i.status === 'Overdue' || i.status === 'Partially Paid') && Number(i.total_amount) - Number(i.amount_paid) > 0)
      .reduce((s, i) => s + (Number(i.total_amount || 0) - Number(i.amount_paid || 0)), 0) * 100
  ) / 100;
  const trustDepositsPrincipal = Math.round(activeLeases.reduce((s, l) => s + Number(l.deposit_principal || 0), 0) * 100) / 100;
  const trustDepositsInterest = Math.round(activeLeases.reduce((s, l) => s + Number(l.deposit_interest_accrued || 0), 0) * 100) / 100;
  const monthlyCommission = Math.round(monthlyRentRoll * (Number(property.commission_pct || 8) / 100) * 100) / 100;

  res.json({
    property,
    kpis: {
      totalUnits,
      occupiedUnits,
      vacantUnits,
      occupancyRate: totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0,
      monthlyRentRoll,
      potentialMarketRent,
      decBilled,
      decCollected,
      collectionRate: decBilled > 0 ? Math.round((decCollected / decBilled) * 100) : 0,
      totalArrears,
      trustDepositsPrincipal,
      trustDepositsInterest,
      monthlyCommission,
      openTicketsCount: maintenance.filter((m) => m.status !== 'Completed').length,
      activeAppsCount: applications.filter((a) => a.stage !== 'Onboarded' && a.stage !== 'Declined').length,
      upcomingViewingsCount: viewings.filter((v) => v.status === 'Scheduled').length,
      workLogsCount: workLogs.length,
    },
    units,
    leases,
    invoices,
    maintenance,
    inspections,
    pipeline: {
      applications,
      viewings,
      shareLinks,
    },
    workLogs,
    documents,
  });
});

propertiesRouter.post('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    landlord_id, name, category, street_address, suburb, city, province,
    postal_code, municipal_account_ref, body_corporate_name, monthly_levy_estimate,
    commission_pct, access_notes,
  } = req.body as Record<string, unknown>;

  if (!landlord_id || !name || !street_address || !suburb || !city || !province) {
    res.status(400).json({ error: 'Missing required property fields' });
    return;
  }

  const db = getDb();
  const assignedAgentId = req.currentUser!.role === 'agent' ? req.currentUser!.id : (req.body.assigned_agent_id ? Number(req.body.assigned_agent_id) : null);
  const result = db.prepare(`
    INSERT INTO properties (
      landlord_id, assigned_agent_id, name, category, street_address, suburb, city, province,
      postal_code, municipal_account_ref, body_corporate_name, monthly_levy_estimate,
      commission_pct, access_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(landlord_id),
    assignedAgentId,
    String(name),
    String(category || 'Residential'),
    String(street_address),
    String(suburb),
    String(city),
    String(province),
    String(postal_code || ''),
    String(municipal_account_ref || ''),
    String(body_corporate_name || ''),
    Number(monthly_levy_estimate || 0),
    Number(commission_pct || 8.0),
    String(access_notes || '')
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

propertiesRouter.put('/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const propId = Number(req.params.id);
  const {
    name, category, street_address, suburb, city, province,
    municipal_account_ref, body_corporate_name, monthly_levy_estimate, commission_pct, access_notes,
  } = req.body as Record<string, unknown>;

  const db = getDb();
  db.prepare(`
    UPDATE properties
    SET name = COALESCE(?, name),
        category = COALESCE(?, category),
        street_address = COALESCE(?, street_address),
        suburb = COALESCE(?, suburb),
        city = COALESCE(?, city),
        province = COALESCE(?, province),
        municipal_account_ref = COALESCE(?, municipal_account_ref),
        body_corporate_name = COALESCE(?, body_corporate_name),
        monthly_levy_estimate = COALESCE(?, monthly_levy_estimate),
        commission_pct = COALESCE(?, commission_pct),
        access_notes = COALESCE(?, access_notes)
    WHERE id = ?
  `).run(
    name !== undefined ? String(name) : null,
    category !== undefined ? String(category) : null,
    street_address !== undefined ? String(street_address) : null,
    suburb !== undefined ? String(suburb) : null,
    city !== undefined ? String(city) : null,
    province !== undefined ? String(province) : null,
    municipal_account_ref !== undefined ? String(municipal_account_ref) : null,
    body_corporate_name !== undefined ? String(body_corporate_name) : null,
    monthly_levy_estimate !== undefined ? Number(monthly_levy_estimate) : null,
    commission_pct !== undefined ? Number(commission_pct) : null,
    access_notes !== undefined ? String(access_notes) : null,
    propId
  );

  res.json({ ok: true });
});

propertiesRouter.post('/:id/units', requireRole('agent'), (req: AuthedRequest, res) => {
  const propertyId = Number(req.params.id);
  const {
    unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
    market_rent, deposit_required, status, electricity_type, water_type, listing_headline,
  } = req.body as Record<string, unknown>;

  if (!unit_number || !market_rent) {
    res.status(400).json({ error: 'Unit number and market rent are required' });
    return;
  }

  const rentNum = Number(market_rent);
  const depNum = deposit_required ? Number(deposit_required) : rentNum * 2;
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO units (
      property_id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
      market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    propertyId,
    String(unit_number),
    String(unit_type || 'Apartment'),
    Number(bedrooms || 1),
    Number(bathrooms || 1),
    Number(parking_bays || 1),
    Number(size_sqm || 65),
    rentNum,
    depNum,
    String(status || 'Vacant'),
    String(electricity_type || 'Prepaid Meter'),
    String(water_type || 'Municipal Billed'),
    String(listing_headline || '')
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

const UNIT_STATUSES = new Set(['Occupied', 'Vacant', 'Under Application', 'Maintenance']);

propertiesRouter.put('/units/:unitId', requireRole('agent'), (req: AuthedRequest, res) => {
  const unitId = Number(req.params.unitId);
  const { status, market_rent, deposit_required, listing_headline } = req.body as Record<string, unknown>;
  const db = getDb();

  const unit = db.prepare('SELECT id, status FROM units WHERE id = ?').get(unitId) as { id: number; status: string } | undefined;
  if (!unit) {
    res.status(404).json({ error: 'Unit not found' });
    return;
  }

  let nextStatus: string | null = null;
  if (status !== undefined) {
    nextStatus = String(status);
    if (!UNIT_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid unit status' });
      return;
    }

    const activeLease = db.prepare("SELECT id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(unitId) as { id: number } | undefined;
    if (activeLease && (nextStatus === 'Vacant' || nextStatus === 'Under Application')) {
      res.status(409).json({ error: 'This unit still has an active lease, so it cannot be marked vacant or under application' });
      return;
    }
    if (!activeLease && nextStatus === 'Occupied') {
      res.status(409).json({ error: 'This unit has no active lease, so it cannot be marked occupied' });
      return;
    }
  }

  let nextRent: number | null = null;
  if (market_rent !== undefined) {
    nextRent = Number(market_rent);
    if (!Number.isFinite(nextRent) || nextRent <= 0) {
      res.status(400).json({ error: 'Market rent must be greater than zero' });
      return;
    }
  }

  let nextDeposit: number | null = null;
  if (deposit_required !== undefined) {
    nextDeposit = Number(deposit_required);
    if (!Number.isFinite(nextDeposit) || nextDeposit < 0) {
      res.status(400).json({ error: 'Deposit must be zero or greater' });
      return;
    }
  }

  db.prepare(`
    UPDATE units
    SET status = COALESCE(?, status),
        market_rent = COALESCE(?, market_rent),
        deposit_required = COALESCE(?, deposit_required),
        listing_headline = COALESCE(?, listing_headline)
    WHERE id = ?
  `).run(
    nextStatus,
    nextRent,
    nextDeposit,
    listing_headline !== undefined ? String(listing_headline) : null,
    unitId
  );
  res.json({ ok: true });
});

propertiesRouter.post('/compliance', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    property_id, unit_id, cert_type, certificate_number, issued_by,
    issue_date, expiry_date, status, notes,
  } = req.body as Record<string, unknown>;

  if (!property_id || !cert_type || !certificate_number || !issue_date || !expiry_date) {
    res.status(400).json({ error: 'Missing required compliance certificate fields' });
    return;
  }

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO compliance_certificates (
      property_id, unit_id, cert_type, certificate_number, issued_by, issue_date, expiry_date, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(property_id),
    unit_id ? Number(unit_id) : null,
    String(cert_type),
    String(certificate_number),
    String(issued_by || 'Certified SA Inspector'),
    String(issue_date),
    String(expiry_date),
    String(status || 'Valid'),
    String(notes || '')
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

propertiesRouter.put('/compliance/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { certificate_number, issued_by, issue_date, expiry_date, status, notes } = req.body as Record<string, unknown>;
  const db = getDb();
  db.prepare(`
    UPDATE compliance_certificates
    SET certificate_number = COALESCE(?, certificate_number),
        issued_by = COALESCE(?, issued_by),
        issue_date = COALESCE(?, issue_date),
        expiry_date = COALESCE(?, expiry_date),
        status = COALESCE(?, status),
        notes = COALESCE(?, notes)
    WHERE id = ?
  `).run(
    certificate_number !== undefined ? String(certificate_number) : null,
    issued_by !== undefined ? String(issued_by) : null,
    issue_date !== undefined ? String(issue_date) : null,
    expiry_date !== undefined ? String(expiry_date) : null,
    status !== undefined ? String(status) : null,
    notes !== undefined ? String(notes) : null,
    id
  );
  res.json({ ok: true });
});
