import { Router } from 'express';
import { getDb, logAgencyActivity } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const inspectionsRouter = Router();

inspectionsRouter.get('/', (req: AuthedRequest, res) => {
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
    where = 'WHERE l.tenant_id = ?';
    params.push(user.id);
  }

  const sql = `
    SELECT i.*,
           un.unit_number, p.name AS property_name, p.suburb, p.city,
           l.lease_code, t.name AS tenant_name, ld.name AS landlord_name
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    JOIN properties p ON p.id = un.property_id
    LEFT JOIN leases l ON l.id = i.lease_id
    LEFT JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = p.landlord_id
    ${where}
    ORDER BY i.scheduled_date DESC, i.id DESC
  `;

  const inspections = (params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all()) as Array<Record<string, unknown>>;
  const itemStmt = db.prepare('SELECT * FROM inspection_items WHERE inspection_id = ? ORDER BY id ASC');
  const ingoingLookupStmt = db.prepare(`
    SELECT id FROM inspections
    WHERE unit_id = ? AND inspection_type = 'Ingoing' AND id != ?
    ORDER BY scheduled_date DESC, id DESC
    LIMIT 1
  `);

  const enriched = inspections.map((insp) => {
    const items = itemStmt.all(Number(insp.id));
    let ingoing_baseline: Array<Record<string, unknown>> = [];
    if (insp.inspection_type !== 'Ingoing') {
      const ingoingRow = ingoingLookupStmt.get(Number(insp.unit_id), Number(insp.id)) as { id: number } | undefined;
      if (ingoingRow) {
        ingoing_baseline = itemStmt.all(ingoingRow.id) as Array<Record<string, unknown>>;
      }
    }
    return {
      ...insp,
      items,
      ingoing_baseline,
    };
  });

  res.json({ inspections: enriched });
});

inspectionsRouter.post('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const { unit_id, lease_id, inspection_type, scheduled_date, overall_summary } = req.body as Record<string, unknown>;
  if (!unit_id || !inspection_type || !scheduled_date) {
    res.status(400).json({ error: 'Unit, inspection type, and scheduled date are required' });
    return;
  }

  const db = getDb();
  let resolvedLeaseId = lease_id ? Number(lease_id) : null;
  if (!resolvedLeaseId) {
    const activeLease = db.prepare("SELECT id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(Number(unit_id)) as { id: number } | undefined;
    resolvedLeaseId = activeLease ? activeLease.id : null;
  }

  const result = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, ?, ?, 'Scheduled', ?)
  `).run(
    Number(unit_id),
    resolvedLeaseId,
    String(inspection_type),
    String(scheduled_date),
    String(overall_summary || 'Scheduled statutory room-by-room condition inspection.')
  );
  const inspId = Number(result.lastInsertRowid);

  const defaultRooms = [
    'Entrance & Security',
    'Lounge & Dining Area',
    'Kitchen & Appliances',
    'Main Bedroom & BICs',
    'Bathrooms & Geyser',
    'Exterior / Balcony / Parking',
  ];
  const insertItem = db.prepare("INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes) VALUES (?, ?, 'Good', '')");
  for (const room of defaultRooms) insertItem.run(inspId, room);

  res.status(201).json({ id: inspId });
});

inspectionsRouter.put('/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const inspId = Number(req.params.id);
  const { status, overall_summary, agent_signed, items } = req.body as {
    status?: string;
    overall_summary?: string;
    agent_signed?: boolean;
    items?: Array<{
      id: number;
      condition: string;
      agent_notes: string;
      estimated_repair_cost: number;
      responsibility: string;
    }>;
  };

  const db = getDb();
  let totalDeduction = 0;

  if (Array.isArray(items)) {
    const updateItem = db.prepare(`
      UPDATE inspection_items
      SET condition = ?, agent_notes = ?, estimated_repair_cost = ?, responsibility = ?
      WHERE id = ? AND inspection_id = ?
    `);
    for (const item of items) {
      const repairCost = Number(item.estimated_repair_cost || 0);
      if (item.responsibility === 'Tenant Deposit') {
        totalDeduction += repairCost;
      }
      updateItem.run(
        item.condition,
        item.agent_notes || '',
        repairCost,
        item.responsibility || 'None',
        item.id,
        inspId
      );
    }
  }

  const completedDate = status === 'Awaiting Tenant Sign-Off' || status === 'Completed & Signed'
    ? new Date().toISOString().slice(0, 10)
    : '';

  db.prepare(`
    UPDATE inspections
    SET status = COALESCE(?, status),
        overall_summary = COALESCE(?, overall_summary),
        agent_signed = COALESCE(?, agent_signed),
        completed_date = CASE WHEN ? != '' THEN ? ELSE completed_date END,
        estimated_deposit_deduction = ?
    WHERE id = ?
  `).run(
    status ?? null,
    overall_summary ?? null,
    agent_signed !== undefined ? (agent_signed ? 1 : 0) : null,
    completedDate,
    completedDate,
    totalDeduction,
    inspId
  );

  res.json({ ok: true, estimated_deposit_deduction: totalDeduction });
});

inspectionsRouter.post('/:id/tenant-sign', requireRole('tenant'), (req: AuthedRequest, res) => {
  const inspId = Number(req.params.id);
  const { tenant_overall_comment, item_comments } = req.body as {
    tenant_overall_comment?: string;
    item_comments?: Array<{ id: number; tenant_notes: string }>;
  };

  const db = getDb();
  const insp = db.prepare(`
    SELECT i.id, i.status, l.tenant_id
    FROM inspections i
    LEFT JOIN leases l ON l.id = i.lease_id
    WHERE i.id = ?
  `).get(inspId) as { id: number; status: string; tenant_id: number | null } | undefined;

  if (!insp) {
    res.status(404).json({ error: 'Inspection not found' });
    return;
  }
  if (Number(insp.tenant_id) !== req.currentUser!.id) {
    res.status(403).json({ error: 'Cannot sign another tenant\'s inspection' });
    return;
  }
  if (insp.status !== 'Awaiting Tenant Sign-Off') {
    res.status(409).json({ error: 'This inspection is not awaiting tenant sign-off' });
    return;
  }

  if (Array.isArray(item_comments)) {
    const stmt = db.prepare('UPDATE inspection_items SET tenant_notes = ? WHERE id = ? AND inspection_id = ?');
    for (const ic of item_comments) {
      stmt.run(ic.tenant_notes || '', ic.id, inspId);
    }
  }

  db.prepare(`
    UPDATE inspections
    SET tenant_signed = 1,
        tenant_overall_comment = ?,
        status = 'Completed & Signed',
        completed_date = CASE WHEN completed_date = '' THEN date('now') ELSE completed_date END
    WHERE id = ?
  `).run(tenant_overall_comment || 'Acknowledged and co-signed via Tenant Portal.', inspId);

  res.json({ ok: true });
});

// Add a custom room/area to an inspection checklist (e.g. Solar Inverter Room, Pool & Pump, Staff Quarters)
inspectionsRouter.post('/:id/items', requireRole('agent'), (req: AuthedRequest, res) => {
  const inspId = Number(req.params.id);
  const { room_area, condition, agent_notes } = req.body as {
    room_area?: string;
    condition?: string;
    agent_notes?: string;
  };
  if (!room_area?.trim()) {
    res.status(400).json({ error: 'Room / area name is required' });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes)
    VALUES (?, ?, ?, ?)
  `).run(inspId, room_area.trim(), condition || 'Good', (agent_notes || '').trim());

  const item = db.prepare('SELECT * FROM inspection_items WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ item });
});

// One-Click Convert Inspection Snag directly into a Maintenance Work Order
inspectionsRouter.post('/:id/items/:itemId/create-ticket', requireRole('agent'), (req: AuthedRequest, res) => {
  const inspId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  const user = req.currentUser!;
  const db = getDb();

  const insp = db.prepare(`
    SELECT i.*, un.unit_number, p.name AS property_name, l.tenant_id
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    JOIN properties p ON p.id = un.property_id
    LEFT JOIN leases l ON l.id = i.lease_id
    WHERE i.id = ?
  `).get(inspId) as Record<string, unknown> | undefined;

  const item = db.prepare('SELECT * FROM inspection_items WHERE id = ? AND inspection_id = ?').get(itemId, inspId) as Record<string, unknown> | undefined;

  if (!insp || !item) {
    res.status(404).json({ error: 'Inspection or room item not found' });
    return;
  }

  const code = `MNT-2026-${Math.floor(200 + Math.random() * 799)}`;
  const estCost = Number(item.estimated_repair_cost || 0);
  const resp = item.responsibility === 'Tenant Deposit' ? 'Tenant' : 'Landlord';
  const title = `${String(insp.inspection_type)} Snag: ${String(item.room_area)}`;
  const desc = `Auto-created from ${String(insp.inspection_type)} inspection (${String(insp.scheduled_date)}) at ${String(insp.unit_number)}, ${String(insp.property_name)}. Condition: ${String(item.condition)}. Notes: ${String(item.agent_notes || 'Action required.')}`;

  const result = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, title, description, category, priority,
      status, quoted_amount, cost_responsibility, access_instructions
    ) VALUES (?, ?, ?, ?, ?, 'General Maintenance', ?, 'Reported', ?, ?, 'Coordinate access via Managing Agent.')
  `).run(
    code,
    Number(insp.unit_id),
    insp.tenant_id ? Number(insp.tenant_id) : null,
    title,
    desc,
    item.condition === 'Damaged / Action Needed' ? 'High' : 'Medium',
    estCost > 0 ? estCost : null,
    resp
  );

  logAgencyActivity(
    user.agency_id || 1,
    user,
    'Inspections',
    `Converted Inspection Snag → ${code}`,
    `${String(item.room_area)} (${String(insp.unit_number)}, ${String(insp.property_name)}) logged for repair.`
  );

  res.status(201).json({ id: Number(result.lastInsertRowid), ticket_code: code });
});
