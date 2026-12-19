import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb } from '../db.ts';
import { attachUser, requireRole } from '../middleware.ts';
import { denyUnlessProperty } from '../access.ts';
import type { AuthedRequest } from '../middleware.ts';

export const shareLinksRouter = Router();

export const DEFAULT_REQUIRED_DOCS = [
  'Certified South African ID / Passport',
  '3 Months Latest Bank Statements',
  '3 Months Latest Payslips / Proof of Income',
  'Proof of Current Residential Address (FICA)',
  'Signed TPN Credit Check Consent Form',
];

function parseDocsJson(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((d) => String(d).trim()).filter(Boolean);
    }
  } catch {
    // fallback below
  }
  return [...DEFAULT_REQUIRED_DOCS];
}

// Agent/Agency: list all generated property share links (agent sees only their assigned properties)
shareLinksRouter.get('/', attachUser, requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();
  const sql = `
    SELECT sl.*,
           p.name AS property_name,
           p.suburb,
           p.city,
           p.street_address,
           un.unit_number,
           un.unit_type,
           un.market_rent
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    LEFT JOIN units un ON un.id = sl.unit_id
    ${user.role === 'agent' ? 'WHERE p.assigned_agent_id = ? OR sl.created_by_agent_id = ?' : ''}
    ORDER BY sl.created_at DESC, sl.id DESC
  `;
  const rows = (user.role === 'agent' ? db.prepare(sql).all(user.id, user.id) : db.prepare(sql).all()) as Array<Record<string, unknown>>;

  const links: Array<Record<string, unknown>> = rows.map((r) => ({
    ...r,
    required_docs: parseDocsJson(r.required_docs_json),
  }));

  res.json({ links, defaultRequiredDocs: DEFAULT_REQUIRED_DOCS });
});

// Agent/Agency: create a new shareable property link with custom document checklist
shareLinksRouter.post('/', attachUser, requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    property_id,
    unit_id,
    recipient_name,
    recipient_email,
    recipient_phone,
    custom_message,
    required_docs,
  } = req.body as {
    property_id?: number | string;
    unit_id?: number | string | null;
    recipient_name?: string;
    recipient_email?: string;
    recipient_phone?: string;
    custom_message?: string;
    required_docs?: string[];
  };

  if (!property_id) {
    res.status(400).json({ error: 'Property is required to generate a share link' });
    return;
  }

  const db = getDb();
  const prop = db.prepare('SELECT id, name FROM properties WHERE id = ?').get(Number(property_id)) as { id: number; name: string } | undefined;
  if (!prop) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }
  if (!denyUnlessProperty(req.currentUser!, Number(property_id), res)) return;

  const cleanedDocs = Array.isArray(required_docs) && required_docs.length > 0
    ? required_docs.map((d) => String(d).trim()).filter(Boolean)
    : [...DEFAULT_REQUIRED_DOCS];

  const token = `pp-${crypto.randomBytes(4).toString('hex')}`;
  const resolvedUnitId = unit_id ? Number(unit_id) : null;

  const result = db.prepare(`
    INSERT INTO property_share_links (
      token, property_id, unit_id, created_by_agent_id, created_by_name,
      recipient_name, recipient_email, recipient_phone, custom_message, required_docs_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    token,
    Number(property_id),
    resolvedUnitId,
    req.currentUser!.id,
    req.currentUser!.name,
    String(recipient_name || '').trim(),
    String(recipient_email || '').trim(),
    String(recipient_phone || '').trim(),
    String(custom_message || '').trim(),
    JSON.stringify(cleanedDocs)
  );

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    token,
    invitePath: `/?invite=${token}`,
    required_docs: cleanedDocs,
  });
});

// Public: inspect a property invite link, checklist status, and unlocked details if eligible
shareLinksRouter.get('/public/:token', (req, res) => {
  const token = String(req.params.token || '').trim();
  const userIdParam = req.query.userId ? Number(req.query.userId) : null;
  const db = getDb();

  const link = db.prepare(`
    SELECT sl.*,
           p.name AS property_name,
           p.category,
           p.street_address,
           p.suburb,
           p.city,
           p.province,
           p.body_corporate_name,
           p.monthly_levy_estimate,
           p.access_notes,
           ag.phone AS agent_phone,
           ag.email AS agent_email,
           ll.name AS landlord_name,
           ll.entity_name AS landlord_entity
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    LEFT JOIN users ag ON ag.id = sl.created_by_agent_id
    LEFT JOIN users ll ON ll.id = p.landlord_id
    WHERE sl.token = ?
  `).get(token) as Record<string, unknown> | undefined;

  if (!link) {
    res.status(404).json({ error: 'This property invite link is invalid or has expired.' });
    return;
  }

  // Increment click count on initial anonymous load
  if (!userIdParam) {
    db.prepare('UPDATE property_share_links SET clicks_count = clicks_count + 1 WHERE id = ?').run(Number(link.id));
  }

  const requiredDocs = parseDocsJson(link.required_docs_json);
  const units = db.prepare(`
    SELECT id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
           market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    FROM units
    WHERE property_id = ?
    ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, id ASC
  `).all(Number(link.property_id), link.unit_id ? Number(link.unit_id) : -1) as Array<Record<string, unknown>>;

  const featuredUnit = units[0] || null;

  let account: Record<string, unknown> | null = null;
  let leadId: number | null = null;
  let submissions: Array<Record<string, unknown>> = [];

  if (userIdParam && Number.isInteger(userIdParam)) {
    const userRow = db.prepare('SELECT id, name, email, phone, role, employer_or_business, monthly_net_income FROM users WHERE id = ?').get(userIdParam) as Record<string, unknown> | undefined;
    if (userRow) {
      account = userRow;
      submissions = db.prepare(`
        SELECT id, doc_name, file_name, notes, status, submitted_at, lead_id
        FROM prospect_doc_submissions
        WHERE share_link_id = ? AND user_id = ?
        ORDER BY submitted_at ASC
      `).all(Number(link.id), userIdParam) as Array<Record<string, unknown>>;

      const matchedLead = db.prepare('SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(String(userRow.email)) as { id: number } | undefined;
      leadId = matchedLead?.id ?? (submissions[0]?.lead_id ? Number(submissions[0].lead_id) : null);
    }
  }

  const submittedNames = new Set(submissions.map((s) => String(s.doc_name)));
  const submittedCount = requiredDocs.filter((d) => submittedNames.has(d)).length;
  const accessGranted = Boolean(account && requiredDocs.length > 0 && submittedCount >= requiredDocs.length);

  res.json({
    link: {
      id: Number(link.id),
      token: String(link.token),
      property_id: Number(link.property_id),
      unit_id: link.unit_id ? Number(link.unit_id) : null,
      created_by_name: String(link.created_by_name),
      agent_phone: String(link.agent_phone || '+27 82 555 0190'),
      agent_email: String(link.agent_email || 'annelize@proppulse.co.za'),
      recipient_name: String(link.recipient_name || ''),
      recipient_email: String(link.recipient_email || ''),
      recipient_phone: String(link.recipient_phone || ''),
      custom_message: String(link.custom_message || ''),
      required_docs: requiredDocs,
    },
    preview: {
      property_name: String(link.property_name),
      category: String(link.category),
      suburb: String(link.suburb),
      city: String(link.city),
      province: String(link.province),
      featured_unit: featuredUnit
        ? {
            id: Number(featuredUnit.id),
            unit_number: String(featuredUnit.unit_number),
            unit_type: String(featuredUnit.unit_type),
            bedrooms: Number(featuredUnit.bedrooms),
            bathrooms: Number(featuredUnit.bathrooms),
            parking_bays: Number(featuredUnit.parking_bays),
            size_sqm: Number(featuredUnit.size_sqm),
            market_rent: Number(featuredUnit.market_rent),
            status: String(featuredUnit.status),
            listing_headline: String(featuredUnit.listing_headline || ''),
          }
        : null,
      unit_count: units.length,
    },
    account,
    leadId,
    submissions,
    checklistProgress: {
      submittedCount,
      totalRequired: requiredDocs.length,
      accessGranted,
    },
    fullPropertyDetails: accessGranted
      ? {
          street_address: String(link.street_address),
          suburb: String(link.suburb),
          city: String(link.city),
          province: String(link.province),
          body_corporate_name: String(link.body_corporate_name || 'Freehold / Direct'),
          monthly_levy_estimate: Number(link.monthly_levy_estimate || 0),
          access_notes: String(link.access_notes || 'Viewing by appointment with your PropPulse SA agent.'),
          landlord_display: String(link.landlord_entity || link.landlord_name || 'Verified Owner'),
          units,
        }
      : null,
  });
});

// Public: prospect creates an account -> automatically added to Leads & Viewings!
shareLinksRouter.post('/public/:token/register', (req, res) => {
  const token = String(req.params.token || '').trim();
  const {
    full_name,
    email,
    phone,
    password,
    id_number,
    employer_name,
    monthly_net_income,
    desired_move_in,
  } = req.body as Record<string, unknown>;

  if (!full_name || !email || !phone) {
    res.status(400).json({ error: 'Full name, email address, and phone number are required to create an account.' });
    return;
  }

  const db = getDb();
  const link = db.prepare(`
    SELECT sl.*, p.name AS property_name, p.suburb, un.id AS resolved_unit_id, un.market_rent
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    LEFT JOIN units un ON un.id = COALESCE(sl.unit_id, (SELECT id FROM units WHERE property_id = sl.property_id ORDER BY CASE WHEN status != 'Occupied' THEN 1 ELSE 2 END LIMIT 1))
    WHERE sl.token = ?
  `).get(token) as Record<string, unknown> | undefined;

  if (!link) {
    res.status(404).json({ error: 'Property invite link not found.' });
    return;
  }

  const cleanName = String(full_name).trim();
  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPhone = String(phone).trim();
  const cleanPassword = String(password || 'prospect123').trim() || 'prospect123';
  const netIncome = Number(monthly_net_income || 0);

  // Create or retrieve user account
  const existingUser = db.prepare('SELECT id, name, email, phone, role FROM users WHERE LOWER(email) = LOWER(?)').get(cleanEmail) as Record<string, unknown> | undefined;
  let userId: number;
  let userRecord: Record<string, unknown>;

  if (existingUser) {
    userId = Number(existingUser.id);
    db.prepare(`
      UPDATE users
      SET phone = CASE WHEN ? != '' THEN ? ELSE phone END,
          id_or_reg_number = CASE WHEN ? != '' THEN ? ELSE id_or_reg_number END,
          employer_or_business = CASE WHEN ? != '' THEN ? ELSE employer_or_business END,
          monthly_net_income = CASE WHEN ? > 0 THEN ? ELSE monthly_net_income END
      WHERE id = ?
    `).run(
      cleanPhone, cleanPhone,
      String(id_number || ''), String(id_number || ''),
      String(employer_name || ''), String(employer_name || ''),
      netIncome, netIncome,
      userId
    );
    userRecord = { ...existingUser, phone: cleanPhone };
  } else {
    const parts = cleanName.split(/\s+/);
    const initials = parts.map((p) => p[0] || '').join('').slice(0, 2).toUpperCase() || 'PR';
    const createdUser = db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status,
        avatar_initials, employer_or_business, monthly_net_income
      ) VALUES ('tenant', ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)
    `).run(
      cleanName,
      cleanEmail,
      cleanPassword,
      cleanPhone,
      String(id_number || ''),
      initials,
      String(employer_name || ''),
      netIncome
    );
    userId = Number(createdUser.lastInsertRowid);
    userRecord = { id: userId, name: cleanName, email: cleanEmail, phone: cleanPhone, role: 'tenant' };
  }

  // Automatically add prospect to Leads section (or update if already in leads)
  const requiredDocs = parseDocsJson(link.required_docs_json);
  const existingLead = db.prepare('SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(cleanEmail) as { id: number } | undefined;
  let leadId: number;

  const rent = Number(link.market_rent || 18000);
  const targetUnitId = link.resolved_unit_id ? Number(link.resolved_unit_id) : null;
  const leadNote = `Registered via Property Invite Link for ${String(link.property_name)}. Account created; document checklist (0/${requiredDocs.length}) pending for full property access.`;

  if (existingLead) {
    leadId = existingLead.id;
    db.prepare(`
      UPDATE leads
      SET phone = CASE WHEN ? != '' THEN ? ELSE phone END,
          preferred_unit_id = COALESCE(preferred_unit_id, ?),
          notes = CASE WHEN notes = '' THEN ? ELSE notes || ' | ' || ? END
      WHERE id = ?
    `).run(cleanPhone, cleanPhone, targetUnitId, leadNote, leadNote, leadId);
  } else {
    const createdLead = db.prepare(`
      INSERT INTO leads (
        full_name, email, phone, source, status, temperature, budget_min, budget_max,
        preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes
      ) VALUES (?, ?, ?, 'Property Invite Link', 'New Lead', 'Warm', ?, ?, ?, ?, ?, '2026-12-09', ?)
    `).run(
      cleanName,
      cleanEmail,
      cleanPhone,
      Math.round(rent * 0.85),
      Math.round(rent * 1.15),
      String(link.suburb || ''),
      String(desired_move_in || '2027-01-01'),
      targetUnitId,
      leadNote
    );
    leadId = Number(createdLead.lastInsertRowid);
  }

  db.prepare('UPDATE property_share_links SET registrations_count = registrations_count + 1 WHERE id = ?').run(Number(link.id));

  res.status(201).json({
    ok: true,
    user: userRecord,
    leadId,
    requiredDocs,
  });
});

// Public: submit a checklist document to unlock full property access
shareLinksRouter.post('/public/:token/submit-doc', (req, res) => {
  const token = String(req.params.token || '').trim();
  const { user_id, doc_name, file_name, notes } = req.body as {
    user_id?: number;
    doc_name?: string;
    file_name?: string;
    notes?: string;
  };

  if (!user_id || !doc_name) {
    res.status(400).json({ error: 'Account user_id and document name are required.' });
    return;
  }

  const db = getDb();
  const link = db.prepare(`
    SELECT sl.*, p.name AS property_name
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    WHERE sl.token = ?
  `).get(token) as Record<string, unknown> | undefined;

  if (!link) {
    res.status(404).json({ error: 'Property invite link not found.' });
    return;
  }

  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(Number(user_id)) as { id: number; name: string; email: string } | undefined;
  if (!user) {
    res.status(404).json({ error: 'Account not found. Please register first.' });
    return;
  }

  const lead = db.prepare('SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(user.email) as { id: number } | undefined;
  const resolvedFileName = String(file_name || `${String(doc_name).toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`).trim();

  db.prepare(`
    INSERT INTO prospect_doc_submissions (share_link_id, user_id, lead_id, doc_name, file_name, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Submitted')
    ON CONFLICT(share_link_id, user_id, doc_name)
    DO UPDATE SET file_name = excluded.file_name, notes = excluded.notes, status = 'Submitted', submitted_at = datetime('now')
  `).run(
    Number(link.id),
    user.id,
    lead?.id ?? null,
    String(doc_name).trim(),
    resolvedFileName,
    String(notes || '').trim()
  );

  // Also log in documents table so agent has a permanent FICA audit record
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Prospect FICA / Access Pack', ?, ?, 'agent_only', ?, 'Uploaded', ?)
  `).run(
    `${user.name} — ${String(doc_name)}`,
    Number(link.property_id),
    user.id,
    resolvedFileName,
    `Submitted by ${user.name} (${user.email}) via Property Invite Link for ${String(link.property_name)}.`
  );

  const requiredDocs = parseDocsJson(link.required_docs_json);
  const submissions = db.prepare(`
    SELECT id, doc_name, file_name, notes, status, submitted_at
    FROM prospect_doc_submissions
    WHERE share_link_id = ? AND user_id = ?
  `).all(Number(link.id), user.id) as Array<Record<string, unknown>>;

  const submittedSet = new Set(submissions.map((s) => String(s.doc_name)));
  const submittedCount = requiredDocs.filter((d) => submittedSet.has(d)).length;
  const accessGranted = submittedCount >= requiredDocs.length;

  if (lead && accessGranted) {
    db.prepare(`
      UPDATE leads
      SET temperature = 'Hot',
          status = CASE WHEN status = 'New Lead' THEN 'Contacted' ELSE status END,
          notes = notes || ' | All ' || ? || ' required access documents submitted — full property access unlocked!'
      WHERE id = ?
    `).run(requiredDocs.length, lead.id);
    db.prepare("UPDATE users SET fica_status = 'Submitted' WHERE id = ?").run(user.id);
  }

  res.json({
    ok: true,
    submittedCount,
    totalRequired: requiredDocs.length,
    accessGranted,
    submissions,
  });
});

// Public: once full access is unlocked, prospect can request a viewing directly onto the agent's calendar
shareLinksRouter.post('/public/:token/request-viewing', (req, res) => {
  const token = String(req.params.token || '').trim();
  const { user_id, viewing_date, notes } = req.body as {
    user_id?: number;
    viewing_date?: string;
    notes?: string;
  };

  if (!user_id || !viewing_date) {
    res.status(400).json({ error: 'Account and preferred viewing date/time are required.' });
    return;
  }

  const db = getDb();
  const link = db.prepare('SELECT * FROM property_share_links WHERE token = ?').get(token) as Record<string, unknown> | undefined;
  if (!link) {
    res.status(404).json({ error: 'Property invite link not found.' });
    return;
  }

  const requiredDocs = parseDocsJson(link.required_docs_json);
  const submissions = db.prepare('SELECT doc_name FROM prospect_doc_submissions WHERE share_link_id = ? AND user_id = ?').all(Number(link.id), Number(user_id)) as Array<{ doc_name: string }>;
  const submittedSet = new Set(submissions.map((s) => s.doc_name));
  if (requiredDocs.filter((d) => submittedSet.has(d)).length < requiredDocs.length) {
    res.status(403).json({ error: 'Please complete the required document checklist before requesting a viewing.' });
    return;
  }

  const user = db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(Number(user_id)) as { id: number; name: string; email: string; phone: string } | undefined;
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const lead = db.prepare('SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(user.email) as { id: number } | undefined;

  const pvRes = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action
    ) VALUES (?, ?, ?, ?, 'Property Invite Link', ?, ?, ?, ?, 'Scheduled', 'Hot', ?, 'Confirm viewing slot with pre-vetted prospect')
  `).run(
    lead?.id ?? null,
    user.name,
    user.phone,
    user.email,
    Number(link.property_id),
    link.unit_id ? Number(link.unit_id) : null,
    String(link.created_by_name || 'Annelize van der Merwe'),
    String(viewing_date).trim(),
    String(notes || 'Requested directly after completing document access checklist.')
  );

  if (lead) {
    db.prepare("UPDATE leads SET status = 'Viewing Scheduled', temperature = 'Hot' WHERE id = ?").run(lead.id);
  }

  res.status(201).json({ ok: true, viewingId: Number(pvRes.lastInsertRowid) });
});
