import type { Response } from 'express';
import { getDb } from './db.ts';
import type { AuthUser } from './middleware.ts';

const DENIED = 'This record belongs to another agent\'s assigned properties';

function assignedAgentId(propertyId: number): number | null | undefined {
  const row = getDb().prepare('SELECT assigned_agent_id FROM properties WHERE id = ?').get(propertyId) as
    | { assigned_agent_id: number | null }
    | undefined;
  if (!row) return undefined;
  return row.assigned_agent_id;
}

export function agentOwnsProperty(user: AuthUser, propertyId: number): boolean {
  if (user.role !== 'agent') return true;
  return Number(assignedAgentId(propertyId)) === user.id;
}

export function denyUnlessProperty(user: AuthUser, propertyId: number, res: Response): boolean {
  if (agentOwnsProperty(user, propertyId)) return true;
  res.status(403).json({ error: DENIED });
  return false;
}

export function propertyIdForUnit(unitId: number): number | null {
  const row = getDb().prepare('SELECT property_id FROM units WHERE id = ?').get(unitId) as { property_id: number } | undefined;
  return row ? Number(row.property_id) : null;
}

export function denyUnlessUnit(user: AuthUser, unitId: number, res: Response): boolean {
  const propertyId = propertyIdForUnit(unitId);
  if (propertyId == null) {
    res.status(404).json({ error: 'Unit not found' });
    return false;
  }
  return denyUnlessProperty(user, propertyId, res);
}

export function denyUnlessLease(user: AuthUser, leaseId: number, res: Response): boolean {
  const row = getDb().prepare(`
    SELECT un.property_id
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    WHERE l.id = ?
  `).get(leaseId) as { property_id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Lease not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessInvoice(user: AuthUser, invoiceId: number, res: Response): boolean {
  const row = getDb().prepare(`
    SELECT un.property_id
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    WHERE i.id = ?
  `).get(invoiceId) as { property_id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Invoice not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessApplication(user: AuthUser, applicationId: number, res: Response): boolean {
  const row = getDb().prepare(`
    SELECT un.property_id
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    WHERE a.id = ?
  `).get(applicationId) as { property_id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Application not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessTicket(user: AuthUser, ticketId: number, res: Response): boolean {
  const row = getDb().prepare(`
    SELECT un.property_id
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    WHERE mt.id = ?
  `).get(ticketId) as { property_id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Ticket not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessInspection(user: AuthUser, inspectionId: number, res: Response): boolean {
  const row = getDb().prepare(`
    SELECT un.property_id
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    WHERE i.id = ?
  `).get(inspectionId) as { property_id: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Inspection not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessViewing(user: AuthUser, viewingId: number, res: Response): boolean {
  const row = getDb().prepare('SELECT property_id FROM property_viewings WHERE id = ?').get(viewingId) as
    | { property_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Viewing record not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function agentCanAccessLead(user: AuthUser, leadId: number): boolean {
  if (user.role !== 'agent') return true;
  const row = getDb().prepare(`
    SELECT ld.id
    FROM leads ld
    LEFT JOIN units un ON un.id = ld.preferred_unit_id
    LEFT JOIN properties p ON p.id = un.property_id
    WHERE ld.id = ?
      AND (
        p.assigned_agent_id = ?
        OR EXISTS (
          SELECT 1 FROM property_viewings pv
          JOIN properties vp ON vp.id = pv.property_id
          WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?
        )
        OR (
          ld.preferred_unit_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM property_viewings pv0 WHERE pv0.lead_id = ld.id)
        )
      )
  `).get(leadId, user.id, user.id) as { id: number } | undefined;
  return Boolean(row);
}

export function denyUnlessLead(user: AuthUser, leadId: number, res: Response): boolean {
  const exists = getDb().prepare('SELECT id FROM leads WHERE id = ?').get(leadId) as { id: number } | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Lead not found' });
    return false;
  }
  if (agentCanAccessLead(user, leadId)) return true;
  res.status(403).json({ error: DENIED });
  return false;
}

export function denyUnlessCompliance(user: AuthUser, certificateId: number, res: Response): boolean {
  const row = getDb().prepare('SELECT property_id FROM compliance_certificates WHERE id = ?').get(certificateId) as
    | { property_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Certificate not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessMarketingPost(user: AuthUser, postId: number, res: Response): boolean {
  const row = getDb().prepare('SELECT property_id FROM marketing_posts WHERE id = ?').get(postId) as
    | { property_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Marketing post not found' });
    return false;
  }
  return denyUnlessProperty(user, Number(row.property_id), res);
}

export function denyUnlessWorkLog(user: AuthUser, workId: number, res: Response): boolean {
  if (user.role !== 'agent') return true;
  const row = getDb().prepare('SELECT agent_id, property_id FROM agent_work_logs WHERE id = ?').get(workId) as
    | { agent_id: number | null; property_id: number | null }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Work log not found' });
    return false;
  }
  if (Number(row.agent_id) === user.id) return true;
  if (row.property_id != null && agentOwnsProperty(user, Number(row.property_id))) return true;
  res.status(403).json({ error: DENIED });
  return false;
}

// A landlord statement covers every property that landlord owns. An agent may
// generate or pay one only when every one of those properties is assigned to them.
export function denyUnlessExclusiveLandlord(user: AuthUser, landlordId: number, res: Response): boolean {
  if (user.role !== 'agent') return true;
  const row = getDb().prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN assigned_agent_id = ? THEN 1 ELSE 0 END) AS mine
    FROM properties
    WHERE landlord_id = ?
  `).get(user.id, landlordId) as { total: number; mine: number };
  if (Number(row.total) > 0 && Number(row.mine) === Number(row.total)) return true;
  res.status(403).json({ error: 'This landlord statement covers properties assigned to another agent' });
  return false;
}

export function denyUnlessStatement(user: AuthUser, statementId: number, res: Response): boolean {
  const row = getDb().prepare('SELECT landlord_id FROM landlord_statements WHERE id = ?').get(statementId) as
    | { landlord_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Statement not found' });
    return false;
  }
  return denyUnlessExclusiveLandlord(user, Number(row.landlord_id), res);
}
