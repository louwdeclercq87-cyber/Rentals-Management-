import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const formsRouter = Router();

function extractGoogleDriveId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const fileMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParam) return idParam[1];
  if (/^[a-zA-Z0-9_-]{12,}$/.test(trimmed)) return trimmed;
  return '';
}

function normalizeDriveFolderUrl(input: string, folderId: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (folderId) return `https://drive.google.com/drive/folders/${folderId}`;
  return 'https://drive.google.com/drive/my-drive';
}

// ============================================================================
// 0. GOOGLE DRIVE CONNECTIONS (PERSONAL = PRIVATE PER AGENT, AGENCY = PRINCIPAL)
// ============================================================================

formsRouter.get('/drive-connections', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const personalConnection = db.prepare(`
    SELECT * FROM google_drive_connections
    WHERE scope = 'personal' AND owner_user_id = ?
    LIMIT 1
  `).get(user.id) as Record<string, unknown> | undefined;

  const agencyConnection = db.prepare(`
    SELECT g.* FROM google_drive_connections g
    JOIN users u ON u.id = g.owner_user_id
    WHERE g.scope = 'agency' AND COALESCE(u.agency_id, 1) = ?
    ORDER BY g.id DESC
    LIMIT 1
  `).get(user.agency_id || 1) as Record<string, unknown> | undefined;

  res.json({
    personalConnection: personalConnection || null,
    agencyConnection: agencyConnection || null,
  });
});

formsRouter.put('/drive-connections/personal', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { account_email, folder_name, folder_url, oauth_client_id, auto_sync } = req.body as Record<string, unknown>;
  const rawUrl = String(folder_url || '').trim();
  const folderId = extractGoogleDriveId(rawUrl);
  const normalizedUrl = normalizeDriveFolderUrl(rawUrl, folderId);

  const db = getDb();
  db.prepare(`
    INSERT INTO google_drive_connections (
      scope, owner_user_id, account_email, folder_name, folder_url, folder_id,
      oauth_client_id, auto_sync, status, connected_at
    ) VALUES ('personal', ?, ?, ?, ?, ?, ?, ?, 'Connected', datetime('now'))
    ON CONFLICT(scope, owner_user_id)
    DO UPDATE SET
      account_email = excluded.account_email,
      folder_name = excluded.folder_name,
      folder_url = excluded.folder_url,
      folder_id = excluded.folder_id,
      oauth_client_id = excluded.oauth_client_id,
      auto_sync = excluded.auto_sync,
      status = 'Connected',
      connected_at = datetime('now')
  `).run(
    user.id,
    String(account_email || user.email).trim(),
    String(folder_name || `${user.name} — Private Forms`).trim(),
    normalizedUrl,
    folderId,
    String(oauth_client_id || '').trim(),
    auto_sync === false ? 0 : 1
  );

  const saved = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id);
  res.json({ ok: true, connection: saved });
});

formsRouter.delete('/drive-connections/personal', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();
  db.prepare("DELETE FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").run(user.id);
  res.json({ ok: true });
});

// STRICTLY Principal-only for Agency Shared Google Drive
formsRouter.put('/drive-connections/agency', requireRole('agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { account_email, folder_name, folder_url, oauth_client_id, auto_sync } = req.body as Record<string, unknown>;
  const rawUrl = String(folder_url || '').trim();
  const folderId = extractGoogleDriveId(rawUrl);
  const normalizedUrl = normalizeDriveFolderUrl(rawUrl, folderId);

  const db = getDb();
  db.prepare("DELETE FROM google_drive_connections WHERE scope = 'agency'").run();
  db.prepare(`
    INSERT INTO google_drive_connections (
      scope, owner_user_id, account_email, folder_name, folder_url, folder_id,
      oauth_client_id, auto_sync, status, connected_at
    ) VALUES ('agency', ?, ?, ?, ?, ?, ?, ?, 'Connected', datetime('now'))
  `).run(
    user.id,
    String(account_email || user.email).trim(),
    String(folder_name || 'PropPulse SA — Official Agency Forms').trim(),
    normalizedUrl,
    folderId,
    String(oauth_client_id || '').trim(),
    auto_sync === false ? 0 : 1
  );

  const saved = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get();
  res.json({ ok: true, connection: saved });
});

formsRouter.delete('/drive-connections/agency', requireRole('agency'), (_req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare("DELETE FROM google_drive_connections WHERE scope = 'agency'").run();
  res.json({ ok: true });
});

formsRouter.post('/drive-connections/:scope/sync-all', requireRole('agent'), (req: AuthedRequest, res) => {
  const scope = String(req.params.scope || '');
  const user = req.currentUser!;
  const db = getDb();

  if (scope === 'agency') {
    if (user.role !== 'agency') {
      res.status(403).json({ error: 'Only the Agency Principal can sync the Agency Forms Google Drive.' });
      return;
    }
    const conn = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get() as Record<string, unknown> | undefined;
    if (!conn) {
      res.status(400).json({ error: 'Connect an Agency Google Drive folder first.' });
      return;
    }
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const upd = db.prepare(`
      UPDATE agency_forms
      SET google_drive_url = CASE WHEN google_drive_url = '' THEN ? ELSE google_drive_url END,
          google_drive_file_id = CASE WHEN google_drive_file_id = '' THEN ? ELSE google_drive_file_id END,
          google_drive_synced_at = ?
      WHERE google_drive_synced_at = '' OR google_drive_url = ''
    `).run(String(conn.folder_url), String(conn.folder_id || ''), now);
    db.prepare('UPDATE google_drive_connections SET last_synced_at = ? WHERE id = ?').run(now, Number(conn.id));
    res.json({ ok: true, syncedCount: Number(upd.changes), lastSyncedAt: now });
    return;
  }

  if (scope === 'personal') {
    const conn = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id) as Record<string, unknown> | undefined;
    if (!conn) {
      res.status(400).json({ error: 'Connect your personal Google Drive folder first.' });
      return;
    }
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const upd = db.prepare(`
      UPDATE agent_personal_forms
      SET google_drive_url = CASE WHEN google_drive_url = '' THEN ? ELSE google_drive_url END,
          google_drive_file_id = CASE WHEN google_drive_file_id = '' THEN ? ELSE google_drive_file_id END,
          google_drive_synced_at = ?
      WHERE created_by_agent_id = ? AND (google_drive_synced_at = '' OR google_drive_url = '')
    `).run(String(conn.folder_url), String(conn.folder_id || ''), now, user.id);
    db.prepare('UPDATE google_drive_connections SET last_synced_at = ? WHERE id = ?').run(now, Number(conn.id));
    res.json({ ok: true, syncedCount: Number(upd.changes), lastSyncedAt: now });
    return;
  }

  res.status(400).json({ error: 'Invalid sync scope' });
});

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
    WHERE role = 'landlord' AND agency_id = ?
    ORDER BY name ASC
  `).all(user.agency_id || 1) as Array<Record<string, unknown>>;

  const tenants = db.prepare(`
    SELECT id, name, email, phone
    FROM users
    WHERE role = 'tenant' AND agency_id = ?
    ORDER BY name ASC
  `).all(user.agency_id || 1) as Array<Record<string, unknown>>;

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
    google_drive_url,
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

  let driveUrl = String(google_drive_url || '').trim();
  let driveFileId = extractGoogleDriveId(driveUrl);
  let syncedAt = driveUrl ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '';

  if (!driveUrl) {
    const personalConn = db.prepare("SELECT folder_url, folder_id, auto_sync FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id) as { folder_url: string; folder_id: string; auto_sync: number } | undefined;
    if (personalConn && personalConn.auto_sync === 1) {
      driveUrl = personalConn.folder_url;
      driveFileId = personalConn.folder_id || '';
      syncedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    }
  }

  const result = db.prepare(`
    INSERT INTO agent_personal_forms (
      created_by_agent_id, target_user_id, target_role, title, category,
      file_name, file_size, form_content, tags, google_drive_url, google_drive_file_id, google_drive_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    targetUser.id,
    targetUser.role,
    cleanTitle,
    String(category || 'Personal Form').trim(),
    resolvedFileName,
    String(file_size || '120 KB').trim(),
    String(form_content || '').trim(),
    String(tags || '').trim(),
    driveUrl,
    driveFileId,
    syncedAt
  );

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    target_role: targetUser.role,
    target_user_name: targetUser.name,
    google_drive_url: driveUrl,
  });
});

formsRouter.put('/personal/:id/drive-link', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const formId = Number(req.params.id);
  const { google_drive_url } = req.body as { google_drive_url?: string };
  const db = getDb();

  const existing = db.prepare('SELECT id FROM agent_personal_forms WHERE id = ? AND created_by_agent_id = ?').get(formId, user.id) as { id: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Personal form not found or access denied.' });
    return;
  }

  let resolvedUrl = String(google_drive_url || '').trim();
  if (!resolvedUrl) {
    const conn = db.prepare("SELECT folder_url FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id) as { folder_url: string } | undefined;
    resolvedUrl = conn?.folder_url || '';
  }
  const fileId = extractGoogleDriveId(resolvedUrl);
  const syncedAt = resolvedUrl ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '';

  db.prepare(`
    UPDATE agent_personal_forms
    SET google_drive_url = ?, google_drive_file_id = ?, google_drive_synced_at = ?
    WHERE id = ? AND created_by_agent_id = ?
  `).run(resolvedUrl, fileId, syncedAt, formId, user.id);

  res.json({ ok: true, google_drive_url: resolvedUrl, google_drive_file_id: fileId, google_drive_synced_at: syncedAt });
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

formsRouter.get('/agency', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();
  const forms = db.prepare(`
    SELECT *
    FROM agency_forms
    WHERE agency_id = ?
    ORDER BY is_mandatory DESC, created_at DESC, id DESC
  `).all(user.agency_id || 1) as Array<Record<string, unknown>>;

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
    google_drive_url,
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

  let driveUrl = String(google_drive_url || '').trim();
  let driveFileId = extractGoogleDriveId(driveUrl);
  let syncedAt = driveUrl ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '';

  if (!driveUrl) {
    const agencyConn = db.prepare("SELECT folder_url, folder_id, auto_sync FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get() as { folder_url: string; folder_id: string; auto_sync: number } | undefined;
    if (agencyConn && agencyConn.auto_sync === 1) {
      driveUrl = agencyConn.folder_url;
      driveFileId = agencyConn.folder_id || '';
      syncedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    }
  }

  const result = db.prepare(`
    INSERT INTO agency_forms (
      uploaded_by_user_id, uploaded_by_name, agency_id, title, category, audience, version,
      file_name, file_size, description, form_content, is_mandatory,
      google_drive_url, google_drive_file_id, google_drive_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    user.name,
    user.agency_id || 1,
    cleanTitle,
    String(category || 'Lease & Mandate').trim(),
    String(audience || 'All Agents').trim(),
    String(version || 'v1.0').trim(),
    resolvedFileName,
    String(file_size || '185 KB').trim(),
    String(description || '').trim(),
    String(form_content || '').trim(),
    is_mandatory ? 1 : 0,
    driveUrl,
    driveFileId,
    syncedAt
  );

  res.status(201).json({ id: Number(result.lastInsertRowid), google_drive_url: driveUrl });
});

// STRICTLY Principal-only: link/sync an agency form to a Google Drive URL
formsRouter.put('/agency/:id/drive-link', requireRole('agency'), (req: AuthedRequest, res) => {
  const formId = Number(req.params.id);
  const { google_drive_url } = req.body as { google_drive_url?: string };
  const db = getDb();

  const existing = db.prepare('SELECT id FROM agency_forms WHERE id = ?').get(formId) as { id: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Agency form not found.' });
    return;
  }

  let resolvedUrl = String(google_drive_url || '').trim();
  if (!resolvedUrl) {
    const conn = db.prepare("SELECT folder_url FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get() as { folder_url: string } | undefined;
    resolvedUrl = conn?.folder_url || '';
  }
  const fileId = extractGoogleDriveId(resolvedUrl);
  const syncedAt = resolvedUrl ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '';

  db.prepare(`
    UPDATE agency_forms
    SET google_drive_url = ?, google_drive_file_id = ?, google_drive_synced_at = ?
    WHERE id = ?
  `).run(resolvedUrl, fileId, syncedAt, formId);

  res.json({ ok: true, google_drive_url: resolvedUrl, google_drive_file_id: fileId, google_drive_synced_at: syncedAt });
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
