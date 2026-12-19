import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';
import { denyUnlessLead, denyUnlessProperty, denyUnlessUnit, denyUnlessViewing } from '../access.ts';

export const leadsRouter = Router();

leadsRouter.get('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const leadsSql = `
    SELECT ld.*,
           un.unit_number AS preferred_unit_number,
           un.market_rent AS preferred_unit_rent,
           p.id AS preferred_property_id,
           p.name AS preferred_property_name,
           (SELECT COUNT(*) FROM property_viewings pv WHERE pv.lead_id = ld.id AND pv.status = 'Attended') AS attended_viewings_count,
           (SELECT COUNT(*) FROM property_viewings pv WHERE pv.lead_id = ld.id) AS total_viewings_count,
           (SELECT MAX(pv.viewing_date) FROM property_viewings pv WHERE pv.lead_id = ld.id AND pv.status = 'Attended') AS last_shown_date,
           (SELECT COUNT(*) FROM prospect_doc_submissions pds WHERE pds.lead_id = ld.id) AS docs_submitted_count
    FROM leads ld
    LEFT JOIN units un ON un.id = ld.preferred_unit_id
    LEFT JOIN properties p ON p.id = un.property_id
    ${user.role === 'agent' ? `
    WHERE (
      p.assigned_agent_id = ?
      OR EXISTS (
        SELECT 1 FROM property_viewings pv2
        JOIN properties p2 ON p2.id = pv2.property_id
        WHERE pv2.lead_id = ld.id AND p2.assigned_agent_id = ?
      )
    )` : ''}
    ORDER BY
      CASE ld.temperature WHEN 'Hot' THEN 1 WHEN 'Warm' THEN 2 ELSE 3 END,
      CASE ld.status
        WHEN 'Shown Property' THEN 1
        WHEN 'Viewing Scheduled' THEN 2
        WHEN 'New Lead' THEN 3
        WHEN 'Contacted' THEN 4
        WHEN 'Application Sent' THEN 5
        WHEN 'Converted' THEN 6
        ELSE 7
      END,
      ld.created_at DESC
  `;
  const leads = (user.role === 'agent' ? db.prepare(leadsSql).all(user.id, user.id) : db.prepare(leadsSql).all()) as Array<Record<string, unknown>>;

  const viewingsSql = `
    SELECT pv.*,
           COALESCE(ld.full_name, pv.prospect_name) AS lead_name,
           COALESCE(ld.phone, pv.prospect_phone) AS lead_phone,
           COALESCE(ld.email, pv.prospect_email) AS lead_email,
           COALESCE(ld.status, 'Calendar Prospect') AS lead_status,
           COALESCE(ld.temperature, CASE WHEN pv.interest_level IN ('Hot', 'Warm', 'Cold') THEN pv.interest_level ELSE 'Warm' END) AS lead_temperature,
           COALESCE(ld.source, pv.prospect_source) AS lead_source,
           CASE WHEN pv.lead_id IS NOT NULL THEN 1 ELSE 0 END AS is_linked_lead,
           p.name AS property_name,
           p.street_address,
           p.suburb,
           p.city,
           un.unit_number,
           un.unit_type,
           un.market_rent,
           app.id AS linked_application_id,
           app.stage AS application_stage,
           app.credit_score AS application_credit_score
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    LEFT JOIN applications app ON app.id = pv.application_id
    ${user.role === 'agent' ? 'WHERE p.assigned_agent_id = ?' : ''}
    ORDER BY pv.viewing_date DESC, pv.id DESC
  `;
  const viewings = (user.role === 'agent' ? db.prepare(viewingsSql).all(user.id) : db.prepare(viewingsSql).all()) as Array<Record<string, unknown>>;

  // Attach shown properties list onto each lead for quick rendering
  const shownMap = new Map<number, Array<{ id: number; label: string; viewing_date: string; status: string; interest_level: string; application_id: number | null; application_stage: string | null }>>();
  const leadAppMap = new Map<number, { id: number; stage: string }>();
  for (const v of viewings) {
    if (v.lead_id === null || v.lead_id === undefined) continue;
    const lid = Number(v.lead_id);
    if (!shownMap.has(lid)) shownMap.set(lid, []);
    const appId = v.linked_application_id ? Number(v.linked_application_id) : null;
    const appStage = v.application_stage ? String(v.application_stage) : null;
    if (appId && appStage && !leadAppMap.has(lid)) {
      leadAppMap.set(lid, { id: appId, stage: appStage });
    }
    shownMap.get(lid)!.push({
      id: Number(v.id),
      label: v.unit_number ? `${String(v.property_name)} — ${String(v.unit_number)}` : String(v.property_name),
      viewing_date: String(v.viewing_date),
      status: String(v.status),
      interest_level: String(v.interest_level),
      application_id: appId,
      application_stage: appStage,
    });
  }

  // Also check applications directly linked by lead_id
  const directLeadApps = db.prepare('SELECT id, lead_id, stage FROM applications WHERE lead_id IS NOT NULL ORDER BY created_at DESC').all() as Array<{ id: number; lead_id: number; stage: string }>;
  for (const da of directLeadApps) {
    if (!leadAppMap.has(da.lead_id)) {
      leadAppMap.set(da.lead_id, { id: da.id, stage: da.stage });
    }
  }

  const enrichedLeads = leads.map((ld) => {
    const linkedApp = leadAppMap.get(Number(ld.id));
    return {
      ...ld,
      linked_application_id: linkedApp?.id ?? null,
      linked_application_stage: linkedApp?.stage ?? null,
      viewings: shownMap.get(Number(ld.id)) || [],
    };
  });

  const totalLeads = leads.length;
  const activeLeads = leads.filter((l) => l.status !== 'Converted' && l.status !== 'Cold / Lost').length;
  const totalShowingsCompleted = viewings.filter((v) => v.status === 'Attended').length;
  const upcomingShowings = viewings.filter((v) => v.status === 'Scheduled').length;
  const hotProspects = leads.filter((l) => l.temperature === 'Hot' && l.status !== 'Cold / Lost').length;
  const coldLeads = leads.filter((l) => l.temperature === 'Cold').length;
  const convertedCount = leads.filter((l) => l.status === 'Converted').length;
  const conversionRate = totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 100) : 0;

  res.json({
    leads: enrichedLeads,
    viewings,
    stats: {
      totalLeads,
      activeLeads,
      totalShowingsCompleted,
      upcomingShowings,
      hotProspects,
      coldLeads,
      conversionRate,
    },
  });
});

leadsRouter.post('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    full_name, email, phone, source, status, temperature, budget_min, budget_max,
    preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes,
    log_initial_viewing, initial_viewing_date, initial_viewing_status, initial_viewing_feedback,
  } = req.body as Record<string, unknown>;

  if (!full_name) {
    res.status(400).json({ error: 'Lead full name is required' });
    return;
  }

  const db = getDb();
  const unitId = preferred_unit_id ? Number(preferred_unit_id) : null;
  if (unitId && !denyUnlessUnit(req.currentUser!, unitId, res)) return;
  const resolvedTemp = temperature === 'Hot' || temperature === 'Cold' ? String(temperature) : 'Warm';
  const resolvedStatus = log_initial_viewing
    ? (initial_viewing_status === 'Attended' ? (resolvedTemp === 'Cold' ? 'Cold / Lost' : 'Shown Property') : 'Viewing Scheduled')
    : String(status || (resolvedTemp === 'Cold' ? 'Cold / Lost' : 'New Lead'));

  const result = db.prepare(`
    INSERT INTO leads (
      full_name, email, phone, source, status, temperature, budget_min, budget_max,
      preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(full_name),
    String(email || ''),
    String(phone || ''),
    String(source || 'Property24'),
    resolvedStatus,
    resolvedTemp,
    Number(budget_min || 0),
    Number(budget_max || 0),
    String(preferred_area || ''),
    String(desired_move_in || ''),
    unitId,
    String(next_follow_up || ''),
    String(notes || '')
  );

  const leadId = Number(result.lastInsertRowid);

  if (log_initial_viewing && unitId) {
    const unitRow = db.prepare('SELECT property_id FROM units WHERE id = ?').get(unitId) as { property_id: number } | undefined;
    if (unitRow) {
      db.prepare(`
        INSERT INTO property_viewings (
          lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        leadId,
        unitRow.property_id,
        unitId,
        req.currentUser!.name,
        String(initial_viewing_date || new Date().toISOString().slice(0, 16).replace('T', ' ')),
        String(initial_viewing_status || 'Scheduled'),
        initial_viewing_status === 'Attended' ? resolvedTemp : 'Pending',
        String(initial_viewing_feedback || '')
      );
    }
  }

  res.status(201).json({ id: leadId });
});

leadsRouter.put('/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const leadId = Number(req.params.id);
  if (!denyUnlessLead(req.currentUser!, leadId, res)) return;
  if (req.body && (req.body as Record<string, unknown>).preferred_unit_id) {
    if (!denyUnlessUnit(req.currentUser!, Number((req.body as Record<string, unknown>).preferred_unit_id), res)) return;
  }
  const {
    full_name, email, phone, source, status, temperature, budget_min, budget_max,
    preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes,
  } = req.body as Record<string, unknown>;

  const db = getDb();
  db.prepare(`
    UPDATE leads
    SET full_name = COALESCE(?, full_name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        source = COALESCE(?, source),
        status = COALESCE(?, status),
        temperature = COALESCE(?, temperature),
        budget_min = COALESCE(?, budget_min),
        budget_max = COALESCE(?, budget_max),
        preferred_area = COALESCE(?, preferred_area),
        desired_move_in = COALESCE(?, desired_move_in),
        preferred_unit_id = CASE WHEN ? IS NOT NULL THEN ? ELSE preferred_unit_id END,
        next_follow_up = COALESCE(?, next_follow_up),
        notes = COALESCE(?, notes)
    WHERE id = ?
  `).run(
    full_name !== undefined ? String(full_name) : null,
    email !== undefined ? String(email) : null,
    phone !== undefined ? String(phone) : null,
    source !== undefined ? String(source) : null,
    status !== undefined ? String(status) : null,
    temperature !== undefined ? String(temperature) : null,
    budget_min !== undefined ? Number(budget_min) : null,
    budget_max !== undefined ? Number(budget_max) : null,
    preferred_area !== undefined ? String(preferred_area) : null,
    desired_move_in !== undefined ? String(desired_move_in) : null,
    preferred_unit_id !== undefined ? 1 : null,
    preferred_unit_id ? Number(preferred_unit_id) : null,
    next_follow_up !== undefined ? String(next_follow_up) : null,
    notes !== undefined ? String(notes) : null,
    leadId
  );

  res.json({ ok: true });
});

leadsRouter.delete('/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const leadId = Number(req.params.id);
  if (!denyUnlessLead(req.currentUser!, leadId, res)) return;
  const db = getDb();
  db.prepare('DELETE FROM leads WHERE id = ?').run(leadId);
  res.json({ ok: true });
});

leadsRouter.post('/viewings', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
    property_id, unit_id, agent_name, viewing_date,
    status, interest_level, feedback, follow_up_action,
  } = req.body as Record<string, unknown>;

  const hasLead = Boolean(lead_id);
  const hasProspect = Boolean(prospect_name && String(prospect_name).trim());

  if ((!hasLead && !hasProspect) || (!property_id && !unit_id) || !viewing_date) {
    res.status(400).json({ error: 'Lead or prospect name, property/unit, and viewing date are required' });
    return;
  }

  const db = getDb();
  let resolvedPropertyId = property_id ? Number(property_id) : 0;
  const resolvedUnitId = unit_id ? Number(unit_id) : null;

  if (!resolvedPropertyId && resolvedUnitId) {
    const u = db.prepare('SELECT property_id FROM units WHERE id = ?').get(resolvedUnitId) as { property_id: number } | undefined;
    if (!u) {
      res.status(404).json({ error: 'Unit not found' });
      return;
    }
    resolvedPropertyId = u.property_id;
  }
  if (!denyUnlessProperty(req.currentUser!, resolvedPropertyId, res)) return;

  const viewingStatus = String(status || 'Scheduled');
  const resolvedLeadId = hasLead ? Number(lead_id) : null;
  if (resolvedLeadId && !denyUnlessLead(req.currentUser!, resolvedLeadId, res)) return;
  const resolvedInterest = String(interest_level || (viewingStatus === 'Attended' ? 'Warm' : 'Pending'));

  const result = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resolvedLeadId,
    hasProspect ? String(prospect_name).trim() : '',
    String(prospect_phone || ''),
    String(prospect_email || ''),
    String(prospect_source || 'Property24'),
    resolvedPropertyId,
    resolvedUnitId,
    String(agent_name || req.currentUser!.name),
    String(viewing_date),
    viewingStatus,
    resolvedInterest,
    String(feedback || ''),
    String(follow_up_action || '')
  );

  // Sync lead status & temperature if linked to an existing lead
  if (resolvedLeadId) {
    const lead = db.prepare('SELECT status FROM leads WHERE id = ?').get(resolvedLeadId) as { status: string } | undefined;
    if (lead && lead.status !== 'Converted' && lead.status !== 'Application Sent') {
      if (viewingStatus === 'Attended') {
        const temp = resolvedInterest === 'Hot' || resolvedInterest === 'Cold' ? resolvedInterest : 'Warm';
        db.prepare("UPDATE leads SET status = ?, temperature = ? WHERE id = ?").run(
          temp === 'Cold' ? 'Cold / Lost' : 'Shown Property',
          temp,
          resolvedLeadId
        );
      } else if (viewingStatus === 'Scheduled' && (lead.status === 'New Lead' || lead.status === 'Contacted')) {
        db.prepare("UPDATE leads SET status = 'Viewing Scheduled' WHERE id = ?").run(resolvedLeadId);
      }
    }
  }

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

leadsRouter.put('/viewings/:id', requireRole('agent'), (req: AuthedRequest, res) => {
  const viewingId = Number(req.params.id);
  const { viewing_date, status, interest_level, feedback, follow_up_action } = req.body as Record<string, unknown>;
  const db = getDb();

  const existing = db.prepare('SELECT lead_id, status FROM property_viewings WHERE id = ?').get(viewingId) as { lead_id: number | null; status: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Viewing record not found' });
    return;
  }
  if (!denyUnlessViewing(req.currentUser!, viewingId, res)) return;

  db.prepare(`
    UPDATE property_viewings
    SET viewing_date = COALESCE(?, viewing_date),
        status = COALESCE(?, status),
        interest_level = COALESCE(?, interest_level),
        feedback = COALESCE(?, feedback),
        follow_up_action = COALESCE(?, follow_up_action)
    WHERE id = ?
  `).run(
    viewing_date !== undefined ? String(viewing_date) : null,
    status !== undefined ? String(status) : null,
    interest_level !== undefined ? String(interest_level) : null,
    feedback !== undefined ? String(feedback) : null,
    follow_up_action !== undefined ? String(follow_up_action) : null,
    viewingId
  );

  if (existing.lead_id && (status === 'Attended' || interest_level === 'Hot' || interest_level === 'Warm' || interest_level === 'Cold')) {
    const temp = interest_level === 'Hot' || interest_level === 'Cold' || interest_level === 'Warm' ? String(interest_level) : null;
    if (temp) {
      db.prepare('UPDATE leads SET temperature = ? WHERE id = ?').run(temp, existing.lead_id);
    }
    if (status === 'Attended') {
      const lead = db.prepare('SELECT status FROM leads WHERE id = ?').get(existing.lead_id) as { status: string } | undefined;
      if (lead && (lead.status === 'New Lead' || lead.status === 'Contacted' || lead.status === 'Viewing Scheduled')) {
        db.prepare('UPDATE leads SET status = ? WHERE id = ?').run(
          temp === 'Cold' ? 'Cold / Lost' : 'Shown Property',
          existing.lead_id
        );
      }
    }
  }

  res.json({ ok: true });
});

// Complete a scheduled calendar viewing and add/update the prospect in Leads & Viewings with Hot/Warm/Cold rating
leadsRouter.post('/viewings/:id/complete', requireRole('agent'), (req: AuthedRequest, res) => {
  const viewingId = Number(req.params.id);
  const {
    attendance,
    temperature,
    feedback,
    follow_up_action,
    budget_min,
    budget_max,
    next_follow_up,
    create_application,
  } = req.body as {
    attendance?: 'Attended' | 'No-Show' | 'Cancelled';
    temperature?: 'Hot' | 'Warm' | 'Cold';
    feedback?: string;
    follow_up_action?: string;
    budget_min?: number;
    budget_max?: number;
    next_follow_up?: string;
    create_application?: boolean;
  };

  const db = getDb();
  const viewing = db.prepare(`
    SELECT pv.*, p.suburb, un.market_rent
    FROM property_viewings pv
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE pv.id = ?
  `).get(viewingId) as Record<string, unknown> | undefined;

  if (!viewing) {
    res.status(404).json({ error: 'Viewing appointment not found' });
    return;
  }
  if (!denyUnlessViewing(req.currentUser!, viewingId, res)) return;

  const finalAttendance = attendance || 'Attended';
  const finalTemp: 'Hot' | 'Warm' | 'Cold' =
    temperature === 'Hot' || temperature === 'Cold'
      ? temperature
      : finalAttendance === 'No-Show' || finalAttendance === 'Cancelled'
      ? 'Cold'
      : 'Warm';

  let resolvedLeadId = viewing.lead_id ? Number(viewing.lead_id) : null;
  let createdNewLead = false;

  const targetLeadStatus =
    finalAttendance === 'Attended'
      ? (finalTemp === 'Cold' ? 'Cold / Lost' : 'Shown Property')
      : 'Cold / Lost';

  if (!resolvedLeadId) {
    // Automatically add calendar prospect into Leads CRM!
    const rent = Number(viewing.market_rent || 15000);
    const created = db.prepare(`
      INSERT INTO leads (
        full_name, email, phone, source, status, temperature, budget_min, budget_max,
        preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2027-01-01', ?, ?, ?)
    `).run(
      String(viewing.prospect_name || 'Viewing Prospect'),
      String(viewing.prospect_email || ''),
      String(viewing.prospect_phone || ''),
      String(viewing.prospect_source || 'Property24'),
      targetLeadStatus,
      finalTemp,
      budget_min !== undefined ? Number(budget_min) : Math.round(rent * 0.85),
      budget_max !== undefined ? Number(budget_max) : Math.round(rent * 1.15),
      String(viewing.suburb || ''),
      viewing.unit_id ? Number(viewing.unit_id) : null,
      String(next_follow_up || ''),
      String(feedback || viewing.feedback || '')
    );
    resolvedLeadId = Number(created.lastInsertRowid);
    createdNewLead = true;
  } else {
    db.prepare(`
      UPDATE leads
      SET temperature = ?,
          status = CASE WHEN status IN ('Converted', 'Application Sent') THEN status ELSE ? END,
          next_follow_up = CASE WHEN ? != '' THEN ? ELSE next_follow_up END
      WHERE id = ?
    `).run(
      finalTemp,
      targetLeadStatus,
      String(next_follow_up || ''),
      String(next_follow_up || ''),
      resolvedLeadId
    );
  }

  db.prepare(`
    UPDATE property_viewings
    SET lead_id = ?,
        status = ?,
        interest_level = ?,
        feedback = COALESCE(NULLIF(?, ''), feedback),
        follow_up_action = COALESCE(NULLIF(?, ''), follow_up_action)
    WHERE id = ?
  `).run(
    resolvedLeadId,
    finalAttendance,
    finalTemp,
    String(feedback || ''),
    String(follow_up_action || ''),
    viewingId
  );

  let applicationId: number | null = viewing.application_id ? Number(viewing.application_id) : null;

  if (create_application && !applicationId) {
    const leadRow = resolvedLeadId
      ? (db.prepare('SELECT * FROM leads WHERE id = ?').get(resolvedLeadId) as Record<string, unknown> | undefined)
      : undefined;

    let targetUnitId = viewing.unit_id ? Number(viewing.unit_id) : 0;
    if (!targetUnitId) {
      const propUnit = db.prepare('SELECT id FROM units WHERE property_id = ? ORDER BY CASE WHEN status != \'Occupied\' THEN 1 ELSE 2 END LIMIT 1').get(Number(viewing.property_id)) as { id: number } | undefined;
      targetUnitId = propUnit?.id || 0;
    }

    if (targetUnitId) {
      const applicantName = String(leadRow?.full_name || viewing.prospect_name || 'Viewing Prospect');
      const applicantEmail = String(leadRow?.email || viewing.prospect_email || `${applicantName.toLowerCase().replace(/\s+/g, '.')}@prospect.co.za`);
      const applicantPhone = String(leadRow?.phone || viewing.prospect_phone || '');
      const rent = Number(viewing.market_rent || 15000);
      const estIncome = Math.max(Number(leadRow?.budget_max || rent) * 3.4, 45000);
      const appNotes = [
        `Linked from completed viewing on ${String(viewing.viewing_date)} (${finalTemp} Lead).`,
        String(feedback || viewing.feedback || ''),
      ].filter(Boolean).join(' ');

      const appRes = db.prepare(`
        INSERT INTO applications (
          unit_id, lead_id, viewing_id, applicant_name, applicant_email, applicant_phone, id_number,
          employer_name, net_monthly_income, credit_score, fica_complete,
          viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes
        ) VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 680, 0, ?, ?, 12, 'FICA & Credit Vetting', ?)
      `).run(
        targetUnitId,
        resolvedLeadId,
        viewingId,
        applicantName,
        applicantEmail,
        applicantPhone,
        estIncome,
        String(viewing.viewing_date || ''),
        String(leadRow?.desired_move_in || '2027-01-01'),
        appNotes
      );
      applicationId = Number(appRes.lastInsertRowid);
      db.prepare('UPDATE property_viewings SET application_id = ? WHERE id = ?').run(applicationId, viewingId);
      if (resolvedLeadId) {
        db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(resolvedLeadId);
      }
      db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(targetUnitId);
    }
  }

  res.json({
    ok: true,
    leadId: resolvedLeadId,
    createdNewLead,
    temperature: finalTemp,
    attendance: finalAttendance,
    applicationId,
  });
});

// Directly start/link a rental application from any property viewing record
leadsRouter.post('/viewings/:id/create-application', requireRole('agent'), (req: AuthedRequest, res) => {
  const viewingId = Number(req.params.id);
  const { net_monthly_income, desired_move_in } = (req.body || {}) as { net_monthly_income?: number; desired_move_in?: string };
  const db = getDb();

  const viewing = db.prepare(`
    SELECT pv.*,
           COALESCE(ld.full_name, pv.prospect_name) AS resolved_name,
           COALESCE(ld.email, pv.prospect_email) AS resolved_email,
           COALESCE(ld.phone, pv.prospect_phone) AS resolved_phone,
           COALESCE(ld.source, pv.prospect_source) AS resolved_source,
           ld.budget_max AS lead_budget_max,
           ld.desired_move_in AS lead_move_in,
           ld.temperature AS lead_temperature,
           un.market_rent
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE pv.id = ?
  `).get(viewingId) as Record<string, unknown> | undefined;

  if (!viewing) {
    res.status(404).json({ error: 'Viewing record not found' });
    return;
  }
  if (!denyUnlessViewing(req.currentUser!, viewingId, res)) return;

  if (viewing.application_id) {
    res.json({ ok: true, applicationId: Number(viewing.application_id), alreadyLinked: true });
    return;
  }

  let targetUnitId = viewing.unit_id ? Number(viewing.unit_id) : 0;
  if (!targetUnitId) {
    const propUnit = db.prepare("SELECT id FROM units WHERE property_id = ? ORDER BY CASE WHEN status != 'Occupied' THEN 1 ELSE 2 END LIMIT 1").get(Number(viewing.property_id)) as { id: number } | undefined;
    targetUnitId = propUnit?.id || 0;
  }
  if (!targetUnitId) {
    res.status(400).json({ error: 'No unit available on this property to attach an application' });
    return;
  }

  const applicantName = String(viewing.resolved_name || 'Viewing Prospect');
  const applicantEmail = String(viewing.resolved_email || `${applicantName.toLowerCase().replace(/\s+/g, '.')}@prospect.co.za`);
  const applicantPhone = String(viewing.resolved_phone || '');
  const rent = Number(viewing.market_rent || 15000);
  const estIncome = net_monthly_income ? Number(net_monthly_income) : Math.max(Number(viewing.lead_budget_max || rent) * 3.4, 45000);
  const stage = viewing.status === 'Scheduled' ? 'Viewing Scheduled' : 'FICA & Credit Vetting';
  const notes = [
    `Linked from property viewing on ${String(viewing.viewing_date)} (${String(viewing.resolved_source)} • ${String(viewing.lead_temperature || viewing.interest_level || 'Warm')}).`,
    String(viewing.feedback || ''),
  ].filter(Boolean).join(' ');

  const appRes = db.prepare(`
    INSERT INTO applications (
      unit_id, lead_id, viewing_id, applicant_name, applicant_email, applicant_phone, id_number,
      employer_name, net_monthly_income, credit_score, fica_complete,
      viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes
    ) VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 680, 0, ?, ?, 12, ?, ?)
  `).run(
    targetUnitId,
    viewing.lead_id ? Number(viewing.lead_id) : null,
    viewingId,
    applicantName,
    applicantEmail,
    applicantPhone,
    estIncome,
    String(viewing.viewing_date || ''),
    String(desired_move_in || viewing.lead_move_in || '2027-01-01'),
    stage,
    notes
  );

  const applicationId = Number(appRes.lastInsertRowid);
  db.prepare('UPDATE property_viewings SET application_id = ? WHERE id = ?').run(applicationId, viewingId);
  if (viewing.lead_id) {
    db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(Number(viewing.lead_id));
  }
  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(targetUnitId);

  res.status(201).json({ ok: true, applicationId, alreadyLinked: false });
});

leadsRouter.post('/:id/convert-to-application', requireRole('agent'), (req: AuthedRequest, res) => {
  const leadId = Number(req.params.id);
  const { unit_id, net_monthly_income } = req.body as { unit_id?: number; net_monthly_income?: number };
  const db = getDb();

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId) as Record<string, unknown> | undefined;
  if (!lead) {
    res.status(404).json({ error: 'Lead not found' });
    return;
  }
  if (!denyUnlessLead(req.currentUser!, leadId, res)) return;

  let targetUnitId = unit_id ? Number(unit_id) : 0;
  if (!targetUnitId) {
    const lastViewing = db.prepare(`
      SELECT unit_id, viewing_date FROM property_viewings
      WHERE lead_id = ? AND unit_id IS NOT NULL
      ORDER BY CASE WHEN status = 'Attended' THEN 1 ELSE 2 END, viewing_date DESC
      LIMIT 1
    `).get(leadId) as { unit_id: number; viewing_date: string } | undefined;
    targetUnitId = lastViewing?.unit_id || Number(lead.preferred_unit_id || 0);
  }

  if (!targetUnitId) {
    const fallbackUnit = req.currentUser!.role === 'agent'
      ? db.prepare(`
          SELECT un.id FROM units un
          JOIN properties p ON p.id = un.property_id
          WHERE un.status != 'Occupied' AND p.assigned_agent_id = ?
          LIMIT 1
        `).get(req.currentUser!.id) as { id: number } | undefined
      : db.prepare("SELECT id FROM units WHERE status != 'Occupied' LIMIT 1").get() as { id: number } | undefined;
    targetUnitId = fallbackUnit?.id || 0;
  }

  if (!targetUnitId) {
    res.status(400).json({ error: 'Select a target unit before converting to an application' });
    return;
  }
  if (!denyUnlessUnit(req.currentUser!, targetUnitId, res)) return;

  const lastViewingForLink = db.prepare(`
    SELECT id, viewing_date, feedback FROM property_viewings
    WHERE lead_id = ?
    ORDER BY CASE WHEN unit_id = ? THEN 1 ELSE 2 END, CASE WHEN status = 'Attended' THEN 1 ELSE 2 END, viewing_date DESC
    LIMIT 1
  `).get(leadId, targetUnitId) as { id: number; viewing_date: string; feedback: string } | undefined;

  const estIncome = net_monthly_income ? Number(net_monthly_income) : Math.max(Number(lead.budget_max || 15000) * 3.4, 45000);
  const notes = [
    `Converted from Leads & Viewings (${String(lead.source)} • ${String(lead.temperature || 'Warm')} Lead).`,
    lastViewingForLink ? `Shown on ${lastViewingForLink.viewing_date}: ${lastViewingForLink.feedback}` : '',
    String(lead.notes || ''),
  ].filter(Boolean).join(' ');

  const appRes = db.prepare(`
    INSERT INTO applications (
      unit_id, lead_id, viewing_id, applicant_name, applicant_email, applicant_phone, id_number,
      employer_name, net_monthly_income, credit_score, fica_complete,
      viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes
    ) VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 680, 0, ?, ?, 12, 'FICA & Credit Vetting', ?)
  `).run(
    targetUnitId,
    leadId,
    lastViewingForLink?.id ?? null,
    String(lead.full_name),
    String(lead.email || `${String(lead.full_name).toLowerCase().replace(/\s+/g, '.')}@prospect.co.za`),
    String(lead.phone || ''),
    estIncome,
    lastViewingForLink?.viewing_date || '',
    String(lead.desired_move_in || '2027-01-01'),
    notes
  );

  const applicationId = Number(appRes.lastInsertRowid);
  if (lastViewingForLink) {
    db.prepare('UPDATE property_viewings SET application_id = ? WHERE id = ?').run(applicationId, lastViewingForLink.id);
  }
  db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(leadId);
  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(targetUnitId);

  res.status(201).json({ ok: true, applicationId });
});

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsLocalDateTime(viewingDate: string, addMinutes = 0): string {
  const cleaned = viewingDate.trim();
  const datePart = cleaned.slice(0, 10);
  const timePart = cleaned.length >= 16 ? cleaned.slice(11, 16) : '10:00';
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 12) - 1, d || 7, hh || 10, (mm || 0) + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}

// Live iCalendar (.ics) feed & download for Google Calendar / Apple Calendar / Outlook
leadsRouter.get('/calendar.ics', (_req: AuthedRequest, res) => {
  const db = getDb();
  const viewings = db.prepare(`
    SELECT pv.*,
           COALESCE(ld.full_name, pv.prospect_name) AS lead_name,
           COALESCE(ld.phone, pv.prospect_phone) AS lead_phone,
           COALESCE(ld.email, pv.prospect_email) AS lead_email,
           COALESCE(ld.source, pv.prospect_source) AS lead_source,
           p.name AS property_name,
           p.street_address,
           p.suburb,
           p.city,
           un.unit_number,
           un.market_rent
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    ORDER BY pv.viewing_date ASC
  `).all() as Array<Record<string, unknown>>;

  const nowStamp = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PropPulse SA//Viewing Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:PropPulse SA — Viewing Calendar',
    'X-WR-TIMEZONE:Africa/Johannesburg',
  ];

  for (const v of viewings) {
    const startStr = formatIcsLocalDateTime(String(v.viewing_date || '2026-12-07 10:00'), 0);
    const endStr = formatIcsLocalDateTime(String(v.viewing_date || '2026-12-07 10:00'), 45);
    const unitLabel = v.unit_number ? ` (${String(v.unit_number)})` : '';
    const summary = `Viewing: ${String(v.property_name)}${unitLabel} — ${String(v.lead_name)}`;
    const location = [v.street_address, v.suburb, v.city, 'South Africa'].filter(Boolean).join(', ');
    const descParts = [
      `Prospect: ${String(v.lead_name)}`,
      v.lead_phone ? `Phone: ${String(v.lead_phone)}` : '',
      v.lead_email ? `Email: ${String(v.lead_email)}` : '',
      `Source: ${String(v.lead_source || 'Direct')}`,
      `Status: ${String(v.status)} (${String(v.interest_level)})`,
      v.market_rent ? `Rent: R ${Number(v.market_rent).toLocaleString('en-ZA')}/mo` : '',
      v.feedback ? `Notes: ${String(v.feedback)}` : '',
      v.follow_up_action ? `Next Step: ${String(v.follow_up_action)}` : '',
    ].filter(Boolean).join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:viewing-${Number(v.id)}@proppulse.co.za`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=Africa/Johannesburg:${startStr}`,
      `DTEND;TZID=Africa/Johannesburg:${endStr}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `LOCATION:${escapeIcsText(location)}`,
      `DESCRIPTION:${escapeIcsText(descParts)}`,
      `STATUS:${v.status === 'Cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  if (_req.query.download === '1') {
    res.setHeader('Content-Disposition', 'attachment; filename="proppulse-viewings.ics"');
  }
  res.send(lines.join('\r\n'));
});
