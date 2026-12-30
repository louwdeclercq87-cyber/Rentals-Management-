import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const communicationsRouter = Router();

function resolvePortalPropertyId(user: AuthedRequest['currentUser']): number | null {
  if (!user) return null;
  const db = getDb();
  if (user.role === 'tenant') {
    const row = db.prepare(`
      SELECT un.property_id AS property_id
      FROM leases l
      JOIN units un ON un.id = l.unit_id
      WHERE l.tenant_id = ? AND l.status != 'Ended'
      ORDER BY l.id DESC
      LIMIT 1
    `).get(user.id) as { property_id: number } | undefined;
    return row ? Number(row.property_id) : null;
  }
  if (user.role === 'landlord') {
    const row = db.prepare(`
      SELECT id AS property_id
      FROM properties
      WHERE landlord_id = ?
      ORDER BY id ASC
      LIMIT 1
    `).get(user.id) as { property_id: number } | undefined;
    return row ? Number(row.property_id) : null;
  }
  return null;
}

const AGENT_MESSAGE_SCOPE = `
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
`;

// People Directory (Scoped per agent's assigned properties; Agency sees all)
communicationsRouter.get('/people', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const landlordsSql = user.role === 'agent'
    ? `
      SELECT u.*,
        (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?) AS property_count,
        (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?) AS unit_count,
        (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.landlord_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended') AS active_rent_roll
      FROM users u
      WHERE u.role = 'landlord'
        AND EXISTS (SELECT 1 FROM properties p WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?)
      ORDER BY u.name ASC
    `
    : `
      SELECT u.*,
        (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id) AS property_count,
        (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.landlord_id = u.id) AS unit_count,
        (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l WHERE l.landlord_id = u.id AND l.status != 'Ended') AS active_rent_roll
      FROM users u
      WHERE u.role = 'landlord' AND u.agency_id = ?
      ORDER BY u.name ASC
    `;

  const landlords = user.role === 'agent'
    ? db.prepare(landlordsSql).all(user.id, user.id, user.id, user.id)
    : db.prepare(landlordsSql).all(user.agency_id || 1);

  const tenantsSql = user.role === 'agent'
    ? `
      SELECT u.*,
        (SELECT p.name || ' — ' || un.unit_number FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended' LIMIT 1) AS current_unit,
        (SELECT l.monthly_rent FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended' LIMIT 1) AS current_rent,
        (SELECT l.end_date FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended' LIMIT 1) AS lease_end_date,
        (SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) FROM invoices i WHERE i.tenant_id = u.id) AS account_balance
      FROM users u
      WHERE u.role = 'tenant'
        AND EXISTS (
          SELECT 1 FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties p ON p.id = un.property_id
          WHERE l.tenant_id = u.id AND p.assigned_agent_id = ?
        )
      ORDER BY u.name ASC
    `
    : `
      SELECT u.*,
        (SELECT p.name || ' — ' || un.unit_number FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS current_unit,
        (SELECT l.monthly_rent FROM leases l WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS current_rent,
        (SELECT l.end_date FROM leases l WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS lease_end_date,
        (SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) FROM invoices i WHERE i.tenant_id = u.id) AS account_balance
      FROM users u
      WHERE u.role = 'tenant' AND u.agency_id = ?
      ORDER BY u.name ASC
    `;

  const tenants = user.role === 'agent'
    ? db.prepare(tenantsSql).all(user.id, user.id, user.id, user.id)
    : db.prepare(tenantsSql).all(user.agency_id || 1);

  res.json({ landlords, tenants });
});

communicationsRouter.post('/people', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    role, name, email, phone, id_or_reg_number, fica_status,
    entity_name, tax_reference, bank_name, bank_account_masked,
    commission_pct, maintenance_auto_approve_limit,
    employer_or_business, monthly_net_income, emergency_contact_name, emergency_contact_phone,
  } = req.body as Record<string, unknown>;

  if (!role || !name || !email) {
    res.status(400).json({ error: 'Role, name, and email are required' });
    return;
  }

  const initials = String(name).trim().split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || 'PP';
  const db = getDb();
  const agencyId = req.currentUser!.agency_id || 1;
  const result = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
      employer_or_business, monthly_net_income, emergency_contact_name, emergency_contact_phone, agency_id
    ) VALUES (?, ?, ?, 'demo123', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(role),
    String(name),
    String(email),
    String(phone || ''),
    String(id_or_reg_number || ''),
    String(fica_status || 'Verified'),
    initials,
    String(entity_name || ''),
    String(tax_reference || ''),
    String(bank_name || ''),
    String(bank_account_masked || ''),
    Number(commission_pct || 8.0),
    Number(maintenance_auto_approve_limit || 2500),
    String(employer_or_business || ''),
    Number(monthly_net_income || 0),
    String(emergency_contact_name || ''),
    String(emergency_contact_phone || ''),
    agencyId
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// Unified Messages, Announcements & Scoped Documents
communicationsRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const aid = user.agency_id || 1;
  let messages: Array<Record<string, unknown>> = [];
  if (user.role === 'agency') {
    messages = db.prepare(`
      SELECT m.*,
             s.name AS sender_name, s.role AS sender_role,
             part.name AS participant_name, part.role AS participant_role,
             p.name AS property_name
      FROM messages m
      JOIN users s ON s.id = m.sender_user_id
      JOIN users part ON part.id = m.participant_user_id
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE COALESCE(p.agency_id, part.agency_id, s.agency_id, 1) = ?
      ORDER BY m.created_at ASC
    `).all(aid);
  } else if (user.role === 'agent') {
    messages = db.prepare(`
      SELECT m.*,
             s.name AS sender_name, s.role AS sender_role,
             part.name AS participant_name, part.role AS participant_role,
             p.name AS property_name
      FROM messages m
      JOIN users s ON s.id = m.sender_user_id
      JOIN users part ON part.id = m.participant_user_id
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE ${AGENT_MESSAGE_SCOPE}
      ORDER BY m.created_at ASC
    `).all(user.id, user.id, user.id, user.id);
  } else {
    messages = db.prepare(`
      SELECT m.*,
             s.name AS sender_name, s.role AS sender_role,
             part.name AS participant_name, part.role AS participant_role,
             p.name AS property_name
      FROM messages m
      JOIN users s ON s.id = m.sender_user_id
      JOIN users part ON part.id = m.participant_user_id
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE m.participant_user_id = ?
      ORDER BY m.created_at ASC
    `).all(user.id);
  }

  let announcements: Array<Record<string, unknown>> = [];
  if (user.role === 'agency') {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE COALESCE(p.agency_id, 1) = ?
      ORDER BY a.created_at DESC
    `).all(aid);
  } else if (user.role === 'agent') {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE (a.property_id IS NULL AND ? = 1) OR p.assigned_agent_id = ?
      ORDER BY a.created_at DESC
    `).all(aid, user.id);
  } else if (user.role === 'landlord') {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE a.audience IN ('All', 'Landlords')
        AND (a.property_id IS NULL OR a.property_id IN (SELECT id FROM properties WHERE landlord_id = ?))
      ORDER BY a.created_at DESC
    `).all(user.id);
  } else {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE a.audience IN ('All', 'Tenants')
        AND (a.property_id IS NULL OR a.property_id IN (
          SELECT un.property_id FROM leases l JOIN units un ON un.id = l.unit_id WHERE l.tenant_id = ?
        ))
      ORDER BY a.created_at DESC
    `).all(user.id);
  }

  let documents: Array<Record<string, unknown>> = [];
  if (user.role === 'agency') {
    documents = db.prepare(`
      SELECT d.*, p.name AS property_name, l.lease_code
      FROM documents d
      LEFT JOIN properties p ON p.id = d.property_id
      LEFT JOIN leases l ON l.id = d.lease_id
      LEFT JOIN users ow ON ow.id = d.owner_user_id
      WHERE COALESCE(p.agency_id, ow.agency_id, 1) = ?
      ORDER BY d.uploaded_at DESC
    `).all(aid);
  } else if (user.role === 'agent') {
    documents = db.prepare(`
      SELECT d.*, p.name AS property_name, l.lease_code
      FROM documents d
      LEFT JOIN properties p ON p.id = d.property_id
      LEFT JOIN leases l ON l.id = d.lease_id
      LEFT JOIN users ow ON ow.id = d.owner_user_id
      WHERE COALESCE(p.agency_id, ow.agency_id, 1) = ?
        AND (d.property_id IS NULL OR p.assigned_agent_id = ?)
      ORDER BY d.uploaded_at DESC
    `).all(aid, user.id);
  } else if (user.role === 'landlord') {
    documents = db.prepare(`
      SELECT d.*, p.name AS property_name, l.lease_code
      FROM documents d
      LEFT JOIN properties p ON p.id = d.property_id
      LEFT JOIN leases l ON l.id = d.lease_id
      WHERE d.visibility IN ('landlord', 'both')
        AND (d.property_id IS NULL OR d.property_id IN (SELECT id FROM properties WHERE landlord_id = ?) OR d.owner_user_id = ?)
      ORDER BY d.uploaded_at DESC
    `).all(user.id, user.id);
  } else {
    documents = db.prepare(`
      SELECT d.*, p.name AS property_name, l.lease_code
      FROM documents d
      LEFT JOIN properties p ON p.id = d.property_id
      LEFT JOIN leases l ON l.id = d.lease_id
      WHERE d.visibility IN ('tenant', 'both')
        AND (
          d.owner_user_id = ?
          OR (d.owner_user_id IS NULL AND (d.property_id IS NULL OR d.property_id IN (
            SELECT un.property_id FROM leases ls JOIN units un ON un.id = ls.unit_id WHERE ls.tenant_id = ?
          )))
        )
      ORDER BY d.uploaded_at DESC
    `).all(user.id, user.id);
  }

  res.json({ messages, announcements, documents });
});

communicationsRouter.post('/messages', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { thread_subject, participant_user_id, property_id, body } = req.body as Record<string, unknown>;

  if (!thread_subject || !body) {
    res.status(400).json({ error: 'Subject and message body are required' });
    return;
  }

  const resolvedParticipant = user.role === 'agent' ? Number(participant_user_id) : user.id;
  if (!resolvedParticipant) {
    res.status(400).json({ error: 'Recipient participant is required' });
    return;
  }

  const db = getDb();
  const resolvedPropertyId = property_id
    ? Number(property_id)
    : (user.role === 'tenant' || user.role === 'landlord' ? resolvePortalPropertyId(user) : null);
  const result = db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(thread_subject),
    resolvedParticipant,
    user.id,
    resolvedPropertyId,
    String(body),
    user.role === 'agent' ? 1 : 0,
    user.role === 'agent' ? 0 : 1
  );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

communicationsRouter.post('/threads/mark-read', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { thread_subject, participant_user_id } = req.body as { thread_subject?: string; participant_user_id?: number };
  const db = getDb();

  if (user.role === 'agent' && thread_subject && participant_user_id) {
    db.prepare('UPDATE messages SET is_read_by_agent = 1 WHERE thread_subject = ? AND participant_user_id = ?').run(thread_subject, participant_user_id);
  } else if (user.role !== 'agent' && thread_subject) {
    db.prepare('UPDATE messages SET is_read_by_participant = 1 WHERE thread_subject = ? AND participant_user_id = ?').run(thread_subject, user.id);
  }

  res.json({ ok: true });
});

communicationsRouter.post('/announcements', requireRole('agent'), (req: AuthedRequest, res) => {
  const { title, body, audience, property_id, priority } = req.body as Record<string, unknown>;
  if (!title || !body) {
    res.status(400).json({ error: 'Title and message body are required' });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO announcements (title, body, audience, property_id, priority)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    String(title),
    String(body),
    String(audience || 'All'),
    property_id ? Number(property_id) : null,
    String(priority || 'Normal')
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

communicationsRouter.post('/documents', requireRole('agent'), (req: AuthedRequest, res) => {
  const { title, category, property_id, lease_id, owner_user_id, visibility, file_name, summary_content } = req.body as Record<string, unknown>;
  if (!title || !category || !summary_content) {
    res.status(400).json({ error: 'Title, category, and document content are required' });
    return;
  }
  const db = getDb();
  const safeName = String(file_name || `${String(title).replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
  const result = db.prepare(`
    INSERT INTO documents (
      title, category, property_id, lease_id, owner_user_id, visibility, file_name, file_size, summary_content
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '320 KB', ?)
  `).run(
    String(title),
    String(category),
    property_id ? Number(property_id) : null,
    lease_id ? Number(lease_id) : null,
    owner_user_id ? Number(owner_user_id) : null,
    String(visibility || 'both'),
    safeName,
    String(summary_content)
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
