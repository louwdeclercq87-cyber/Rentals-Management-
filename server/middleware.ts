import type { Request, Response, NextFunction } from 'express';
import { getDb } from './db.ts';

export interface AuthUser {
  id: number;
  role: 'agency' | 'agent' | 'landlord' | 'tenant';
  name: string;
  email: string;
  phone: string;
  id_or_reg_number: string;
  fica_status: string;
  avatar_initials: string;
  entity_name: string;
  tax_reference: string;
  bank_name: string;
  bank_account_masked: string;
  commission_pct: number;
  maintenance_auto_approve_limit: number;
  employer_or_business: string;
  monthly_net_income: number;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  branch?: string;
  agent_split_pct?: number;
  monthly_target?: number;
  ffc_expiry_date?: string;
  agency_id: number;
}

export interface AuthedRequest extends Request {
  currentUser?: AuthUser;
}

export function attachUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  const rawHeader = req.header('x-user-id');
  const userId = rawHeader ? Number(rawHeader) : 1;
  if (!Number.isInteger(userId) || userId <= 0) {
    res.status(401).json({ error: 'Invalid X-User-Id header' });
    return;
  }

  const db = getDb();
  const user = db.prepare(`
    SELECT id, role, name, email, phone, id_or_reg_number, fica_status, avatar_initials,
           entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
           maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
           emergency_contact_name, emergency_contact_phone, branch, agent_split_pct,
           monthly_target, ffc_expiry_date, COALESCE(agency_id, 1) AS agency_id
    FROM users WHERE id = ?
  `).get(userId) as AuthUser | undefined;

  if (!user) {
    res.status(401).json({ error: 'User not found' });
    return;
  }

  req.currentUser = user;
  next();
}

export function requireRole(...roles: Array<'agency' | 'agent' | 'landlord' | 'tenant'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const allowed = roles.includes('agent') && !roles.includes('agency') ? [...roles, 'agency'] : roles;
    if (!req.currentUser || !allowed.includes(req.currentUser.role)) {
      res.status(403).json({ error: 'Forbidden for current portal role' });
      return;
    }
    next();
  };
}
