import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';
import { denyUnlessCompliance, denyUnlessProperty, denyUnlessUnit } from '../access.ts';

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
  if (!denyUnlessProperty(req.currentUser!, propId, res)) return;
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
  if (!denyUnlessProperty(req.currentUser!, propertyId, res)) return;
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

propertiesRouter.put('/units/:unitId', requireRole('agent'), (req: AuthedRequest, res) => {
  const unitId = Number(req.params.unitId);
  if (!denyUnlessUnit(req.currentUser!, unitId, res)) return;
  const { status, market_rent, deposit_required, listing_headline } = req.body as Record<string, unknown>;
  const db = getDb();
  db.prepare(`
    UPDATE units
    SET status = COALESCE(?, status),
        market_rent = COALESCE(?, market_rent),
        deposit_required = COALESCE(?, deposit_required),
        listing_headline = COALESCE(?, listing_headline)
    WHERE id = ?
  `).run(
    status !== undefined ? String(status) : null,
    market_rent !== undefined ? Number(market_rent) : null,
    deposit_required !== undefined ? Number(deposit_required) : null,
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
  if (!denyUnlessProperty(req.currentUser!, Number(property_id), res)) return;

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
  if (!denyUnlessCompliance(req.currentUser!, id, res)) return;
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
