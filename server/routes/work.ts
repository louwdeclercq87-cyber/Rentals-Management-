import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';
import { denyUnlessProperty, denyUnlessUnit, denyUnlessWorkLog } from '../access.ts';

export const workRouter = Router();

workRouter.get('/', requireRole('agent', 'agency', 'landlord'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let where = '';
  const params: Array<number> = [];
  if (user.role === 'landlord') {
    where = 'WHERE w.visible_to_landlord = 1 AND p.landlord_id = ?';
    params.push(user.id);
  } else if (user.role === 'agent') {
    where = 'WHERE (w.agent_id = ? OR p.assigned_agent_id = ?)';
    params.push(user.id, user.id);
  }

  const sql = `
    SELECT w.*,
           p.name AS property_name, p.suburb, p.city, p.landlord_id,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           un.unit_number
    FROM agent_work_logs w
    LEFT JOIN properties p ON p.id = w.property_id
    LEFT JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN units un ON un.id = w.unit_id
    ${where}
    ORDER BY w.work_date DESC, w.id DESC
  `;

  const logs = (params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all()) as Array<Record<string, unknown>>;

  const totalEntries = logs.length;
  const totalHours = Math.round(logs.reduce((s, l) => s + Number(l.hours_spent || 0), 0) * 10) / 10;
  const featuredCount = logs.filter((l) => Number(l.featured) === 1).length;
  const sharedWithLandlords = logs.filter((l) => Number(l.visible_to_landlord) === 1).length;

  // Live portfolio track record metrics (scoped to this agent when role === 'agent')
  const completedViewings = user.role === 'agent'
    ? Number((db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Attended'").get(user.id) as { c: number }).c)
    : Number((db.prepare("SELECT COUNT(*) AS c FROM property_viewings WHERE status = 'Attended'").get() as { c: number }).c);
  const activeLeases = user.role === 'agent'
    ? Number((db.prepare("SELECT COUNT(*) AS c FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = ? AND l.status != 'Ended'").get(user.id) as { c: number }).c)
    : Number((db.prepare("SELECT COUNT(*) AS c FROM leases WHERE status != 'Ended'").get() as { c: number }).c);
  const publishedPosts = user.role === 'agent'
    ? Number((db.prepare("SELECT COUNT(*) AS c FROM marketing_posts mp JOIN properties p ON p.id = mp.property_id WHERE p.assigned_agent_id = ? AND mp.status = 'Published'").get(user.id) as { c: number }).c)
    : Number((db.prepare("SELECT COUNT(*) AS c FROM marketing_posts WHERE status = 'Published'").get() as { c: number }).c);

  res.json({
    logs,
    stats: {
      totalEntries,
      totalHours,
      featuredCount,
      sharedWithLandlords,
      completedViewings,
      activeLeases,
      publishedPosts,
    },
  });
});

workRouter.post('/', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const {
    property_id, unit_id, work_type, title, description, outcome,
    hours_spent, work_date, visible_to_landlord, featured,
  } = req.body as Record<string, unknown>;

  if (!title || !description) {
    res.status(400).json({ error: 'Work title and description are required' });
    return;
  }
  if (property_id && !denyUnlessProperty(req.currentUser!, Number(property_id), res)) return;
  if (!property_id && unit_id && !denyUnlessUnit(req.currentUser!, Number(unit_id), res)) return;

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO agent_work_logs (
      agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome,
      hours_spent, work_date, visible_to_landlord, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.currentUser!.id,
    req.currentUser!.name,
    property_id ? Number(property_id) : null,
    unit_id ? Number(unit_id) : null,
    String(work_type || 'Property Viewing'),
    String(title),
    String(description),
    String(outcome || ''),
    Number(hours_spent || 1.0),
    String(work_date || new Date().toISOString().slice(0, 10)),
    visible_to_landlord === false ? 0 : 1,
    featured ? 1 : 0
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

workRouter.put('/:id', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!denyUnlessWorkLog(req.currentUser!, id, res)) return;
  const { title, description, outcome, hours_spent, work_date, work_type, visible_to_landlord, featured } = req.body as Record<string, unknown>;
  const db = getDb();

  db.prepare(`
    UPDATE agent_work_logs
    SET title = COALESCE(?, title),
        description = COALESCE(?, description),
        outcome = COALESCE(?, outcome),
        hours_spent = COALESCE(?, hours_spent),
        work_date = COALESCE(?, work_date),
        work_type = COALESCE(?, work_type),
        visible_to_landlord = COALESCE(?, visible_to_landlord),
        featured = COALESCE(?, featured)
    WHERE id = ?
  `).run(
    title !== undefined ? String(title) : null,
    description !== undefined ? String(description) : null,
    outcome !== undefined ? String(outcome) : null,
    hours_spent !== undefined ? Number(hours_spent) : null,
    work_date !== undefined ? String(work_date) : null,
    work_type !== undefined ? String(work_type) : null,
    visible_to_landlord !== undefined ? (visible_to_landlord ? 1 : 0) : null,
    featured !== undefined ? (featured ? 1 : 0) : null,
    id
  );

  res.json({ ok: true });
});

workRouter.delete('/:id', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!denyUnlessWorkLog(req.currentUser!, id, res)) return;
  const db = getDb();
  db.prepare('DELETE FROM agent_work_logs WHERE id = ?').run(id);
  res.json({ ok: true });
});
