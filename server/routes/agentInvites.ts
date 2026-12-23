import { Router } from 'express';
import { getDb } from '../db.ts';
import { createSession } from '../middleware.ts';

export const agentInvitesRouter = Router();

// Public: validate an agent sign-up invitation token and return agency + invite details
agentInvitesRouter.get('/:token', (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!token) {
    res.status(400).json({ error: 'Invitation token is required' });
    return;
  }

  const db = getDb();
  const invite = db.prepare(`
    SELECT ai.*,
           s.agency_name, s.trading_as, s.headquarters, s.principal_email
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.token = ?
  `).get(token) as Record<string, unknown> | undefined;

  if (!invite) {
    res.status(404).json({ error: 'This agent invitation link is invalid or has expired.' });
    return;
  }

  res.json({
    invitation: {
      id: invite.id,
      token: invite.token,
      agency_id: invite.agency_id,
      agency_name: invite.agency_name || 'PropPulse SA',
      trading_as: invite.trading_as || 'PropPulse SA',
      headquarters: invite.headquarters || '',
      invited_by_name: invite.invited_by_name,
      agent_name: invite.agent_name,
      agent_email: invite.agent_email,
      branch: invite.branch,
      agent_split_pct: invite.agent_split_pct,
      monthly_target: invite.monthly_target,
      status: invite.status,
      created_at: invite.created_at,
      accepted_at: invite.accepted_at,
    },
  });
});

// Public: complete agent account sign-up using an invitation token
agentInvitesRouter.post('/:token/signup', (req, res) => {
  const token = String(req.params.token || '').trim();
  const { name, phone, ffc_number, ffc_expiry_date, password } = req.body as {
    name?: string;
    phone?: string;
    ffc_number?: string;
    ffc_expiry_date?: string;
    password?: string;
  };

  if (!password || password.trim().length < 4) {
    res.status(400).json({ error: 'Please choose a password (at least 4 characters).' });
    return;
  }

  const db = getDb();
  const invite = db.prepare(`
    SELECT ai.*, s.trading_as, s.agency_name
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.token = ?
  `).get(token) as Record<string, unknown> | undefined;

  if (!invite) {
    res.status(404).json({ error: 'Invitation link not found.' });
    return;
  }
  if (invite.status === 'Revoked') {
    res.status(410).json({ error: 'This agent invitation was revoked by the Agency Principal.' });
    return;
  }
  if (invite.status === 'Accepted') {
    res.status(409).json({ error: 'This invitation has already been used. Please sign in with your agent email and password.' });
    return;
  }

  const agentEmail = String(invite.agent_email).trim().toLowerCase();
  const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(agentEmail);
  if (existingUser) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in directly.' });
    return;
  }

  const resolvedName = (name || String(invite.agent_name)).trim();
  const initials = resolvedName
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AG';
  const agencyId = Number(invite.agency_id || 1);
  const entityName = String(invite.trading_as || invite.agency_name || 'PropPulse SA');
  const branch = String(invite.branch || 'Main Branch');

  const result = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    ) VALUES ('agent', ?, ?, ?, ?, ?, 'Verified', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resolvedName,
    agentEmail,
    password.trim(),
    String(phone || '').trim(),
    String(ffc_number || `FFC-2026-${Math.floor(10000 + Math.random() * 89999)}`).trim(),
    initials,
    entityName,
    branch,
    Number(invite.agent_split_pct || 60),
    Number(invite.monthly_target || 15000),
    String(ffc_expiry_date || '2027-12-31').trim(),
    agencyId
  );

  const newUserId = Number(result.lastInsertRowid);

  db.prepare(`
    UPDATE agent_invitations
    SET status = 'Accepted',
        accepted_user_id = ?,
        accepted_at = datetime('now')
    WHERE id = ?
  `).run(newUserId, Number(invite.id));

  const newUser = db.prepare(`
    SELECT id, role, name, email, phone, id_or_reg_number, fica_status, avatar_initials,
           entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    FROM users WHERE id = ?
  `).get(newUserId);

  res.status(201).json({
    ok: true,
    user: newUser,
    token: createSession(newUserId),
    agency: {
      id: agencyId,
      trading_as: entityName,
    },
  });
});
