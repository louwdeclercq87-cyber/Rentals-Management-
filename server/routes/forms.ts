import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const formsRouter = Router();

// ============================================================================
// 1. AGENT PERSONAL FORMS VAULT (STRICTLY PRIVATE TO CREATING AGENT ONLY)
// ============================================================================

formsRouter.get('/personal', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  // STRICT ISOLATION: Only forms where created_by_agent_id === req.currentUser.id
  const forms = db.prepare(`
    SELECT pf.*,
           tu.name AS target_user_name,
           tu.email AS target_user_email,
           tu.phone AS target_user_phone,
           tu.entity_name AS target_entity_name
    FROM agent_personal_forms pf
    JOIN users tu ON tu.id = pf.target_user_id
    WHERE pf.created_by_agent_id = ?
    ORDER BY pf.created_at DESC, pf.id DESC
  `).all(user.id) as Array<Record<string, unknown>>;

  const landlords = db.prepare(`
    SELECT id, name, email, phone, entity_name
    FROM users
    WHERE role = 'landlord'
    ORDER BY name ASC
  `).all() as Array<Record<string, unknown>>;

  const tenants = db.prepare(`
    SELECT id, name, email, phone
    FROM users
    WHERE role = 'tenant'
    ORDER BY name ASC
  `).all() as Array<Record<string, unknown>>;

  res.json({
    forms,
    landlords,
    tenants,
    ownerName: user.name,
  });
});

formsRouter.post('/personal', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const {
    target_user_id,
    title,
    category,
    file_name,
    file_size,
    form_content,
    tags,
  } = req.body as Record<string, unknown>;

  if (!target_user_id || !title || !String(title).trim()) {
    res.status(400).json({ error: 'Target tenant/landlord and form title are required.' });
    return;
  }

  const db = getDb();
  const targetUser = db.prepare("SELECT id, role, name FROM users WHERE id = ? AND role IN ('tenant', 'landlord')").get(Number(target_user_id)) as {
    id: number;
    role: 'tenant' | 'landlord';
    name: string;
  } | undefined;

  if (!targetUser) {
    res.status(404).json({ error: 'Selected tenant or landlord was not found.' });
    return;
  }

  const cleanTitle = String(title).trim();
  const resolvedFileName =
    String(file_name || '').trim() ||
    `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`;

  const result = db.prepare(`
    INSERT INTO agent_personal_forms (
      created_by_agent_id, target_user_id, target_role, title, category,
      file_name, file_size, form_content, tags
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    targetUser.id,
    targetUser.role,
    cleanTitle,
    String(category || 'Personal Form').trim(),
    resolvedFileName,
    String(file_size || '120 KB').trim(),
    String(form_content || '').trim(),
    String(tags || '').trim()
  );

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    target_role: targetUser.role,
    target_user_name: targetUser.name,
  });
});

formsRouter.delete('/personal/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const formId = Number(req.params.id);
  const db = getDb();

  // STRICT ISOLATION: Cannot delete another agent's personal form
  const result = db.prepare('DELETE FROM agent_personal_forms WHERE id = ? AND created_by_agent_id = ?').run(formId, user.id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Personal form not found or you do not have access to it.' });
    return;
  }

  res.json({ ok: true });
});

// ============================================================================
// 2. AGENCY FORMS DATABASE (PRINCIPAL UPLOADS, WHOLE AGENCY CAN USE)
// ============================================================================

formsRouter.get('/agency', requireRole('agent'), (_req: AuthedRequest, res) => {
  const db = getDb();
  const forms = db.prepare(`
    SELECT *
    FROM agency_forms
    ORDER BY is_mandatory DESC, created_at DESC, id DESC
  `).all() as Array<Record<string, unknown>>;

  res.json({ forms });
});

// STRICTLY Principal-only upload
formsRouter.post('/agency', requireRole('agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const {
    title,
    category,
    audience,
    version,
    file_name,
    file_size,
    description,
    form_content,
    is_mandatory,
  } = req.body as Record<string, unknown>;

  if (!title || !String(title).trim()) {
    res.status(400).json({ error: 'Agency form title is required.' });
    return;
  }

  const db = getDb();
  const cleanTitle = String(title).trim();
  const resolvedFileName =
    String(file_name || '').trim() ||
    `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`;

  const result = db.prepare(`
    INSERT INTO agency_forms (
      uploaded_by_user_id, uploaded_by_name, title, category, audience, version,
      file_name, file_size, description, form_content, is_mandatory
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    user.name,
    cleanTitle,
    String(category || 'Lease & Mandate').trim(),
    String(audience || 'All Agents').trim(),
    String(version || 'v1.0').trim(),
    resolvedFileName,
    String(file_size || '185 KB').trim(),
    String(description || '').trim(),
    String(form_content || '').trim(),
    is_mandatory ? 1 : 0
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// Track agency form download/usage
formsRouter.post('/agency/:id/download', requireRole('agent'), (req: AuthedRequest, res) => {
  const formId = Number(req.params.id);
  const db = getDb();
  const form = db.prepare('SELECT * FROM agency_forms WHERE id = ?').get(formId) as Record<string, unknown> | undefined;
  if (!form) {
    res.status(404).json({ error: 'Agency form not found.' });
    return;
  }
  db.prepare('UPDATE agency_forms SET download_count = download_count + 1 WHERE id = ?').run(formId);
  res.json({ ok: true, form });
});

// Copy an official agency form into the calling agent's private personal forms for a specific tenant/landlord
formsRouter.post('/agency/:id/copy-to-personal', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const formId = Number(req.params.id);
  const { target_user_id, custom_title } = req.body as { target_user_id?: number; custom_title?: string };

  if (!target_user_id) {
    res.status(400).json({ error: 'Select a tenant or landlord to attach this personal copy to.' });
    return;
  }

  const db = getDb();
  const agencyForm = db.prepare('SELECT * FROM agency_forms WHERE id = ?').get(formId) as Record<string, unknown> | undefined;
  if (!agencyForm) {
    res.status(404).json({ error: 'Agency form not found.' });
    return;
  }

  const targetUser = db.prepare("SELECT id, role, name FROM users WHERE id = ? AND role IN ('tenant', 'landlord')").get(Number(target_user_id)) as {
    id: number;
    role: 'tenant' | 'landlord';
    name: string;
  } | undefined;
  if (!targetUser) {
    res.status(404).json({ error: 'Target tenant or landlord not found.' });
    return;
  }

  const title = custom_title?.trim() || `${String(agencyForm.title)} — ${targetUser.name}`;
  const resInsert = db.prepare(`
    INSERT INTO agent_personal_forms (
      created_by_agent_id, target_user_id, target_role, title, category,
      file_name, file_size, form_content, tags
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'copied-from-agency')
  `).run(
    user.id,
    targetUser.id,
    targetUser.role,
    title,
    String(agencyForm.category || 'Personal Form'),
    String(agencyForm.file_name || ''),
    String(agencyForm.file_size || '185 KB'),
    String(agencyForm.form_content || agencyForm.description || '')
  );

  db.prepare('UPDATE agency_forms SET download_count = download_count + 1 WHERE id = ?').run(formId);
  res.status(201).json({ id: Number(resInsert.lastInsertRowid) });
});

// STRICTLY Principal-only delete
formsRouter.delete('/agency/:id', requireRole('agency'), (req: AuthedRequest, res) => {
  const formId = Number(req.params.id);
  const db = getDb();
  const result = db.prepare('DELETE FROM agency_forms WHERE id = ?').run(formId);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Agency form not found.' });
    return;
  }
  res.json({ ok: true });
});
