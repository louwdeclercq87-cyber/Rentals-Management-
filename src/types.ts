export type UserRole = 'agent' | 'landlord' | 'tenant';

export interface User {
  id: number;
  role: UserRole;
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
}

export interface PersonaSummary {
  id: number;
  role: UserRole;
  name: string;
  email: string;
  avatar_initials: string;
  entity_name: string;
  phone: string;
  property_count: number;
  active_unit_label: string | null;
}

export interface PortalBadges {
  unreadMessages: number;
  pendingMaintenanceApprovals: number;
  unpaidInvoices: number;
  unsignedInspections: number;
  pendingApplications: number;
}

export interface Unit {
  id: number;
  property_id: number;
  unit_number: string;
  unit_type: string;
  bedrooms: number;
  bathrooms: number;
  parking_bays: number;
  size_sqm: number;
  market_rent: number;
  deposit_required: number;
  status: 'Occupied' | 'Vacant' | 'Under Application' | 'Maintenance';
  electricity_type: string;
  water_type: string;
  listing_headline: string;
  active_lease_id?: number | null;
  lease_code?: string | null;
  lease_rent?: number | null;
  lease_end_date?: string | null;
  lease_status?: string | null;
  tenant_name?: string | null;
  tenant_email?: string | null;
}

export interface ComplianceCertificate {
  id: number;
  property_id: number;
  unit_id: number | null;
  unit_number?: string | null;
  cert_type: string;
  certificate_number: string;
  issued_by: string;
  issue_date: string;
  expiry_date: string;
  status: 'Valid' | 'Expiring Soon' | 'Expired';
  notes: string;
}

export interface Property {
  id: number;
  landlord_id: number;
  landlord_name?: string;
  landlord_entity?: string;
  landlord_email?: string;
  landlord_phone?: string;
  name: string;
  category: 'Residential' | 'Commercial' | 'Mixed-Use';
  street_address: string;
  suburb: string;
  city: string;
  province: string;
  postal_code: string;
  municipal_account_ref: string;
  body_corporate_name: string;
  monthly_levy_estimate: number;
  commission_pct: number;
  access_notes: string;
  units: Unit[];
  compliance: ComplianceCertificate[];
}

export interface Application {
  id: number;
  unit_id: number;
  property_id: number;
  unit_number: string;
  unit_type: string;
  market_rent: number;
  deposit_required: number;
  property_name: string;
  suburb: string;
  city: string;
  landlord_name: string;
  applicant_name: string;
  applicant_email: string;
  applicant_phone: string;
  id_number: string;
  employer_name: string;
  net_monthly_income: number;
  credit_score: number;
  fica_complete: number;
  viewing_date: string;
  desired_move_in: string;
  proposed_lease_months: number;
  stage: 'New Inquiry' | 'Viewing Scheduled' | 'FICA & Credit Vetting' | 'Landlord Review' | 'Approved' | 'Onboarded' | 'Declined';
  agent_notes: string;
  landlord_recommendation: string;
  created_at: string;
}

export interface Lease {
  id: number;
  lease_code: string;
  unit_id: number;
  tenant_id: number;
  landlord_id: number;
  property_id: number;
  unit_number: string;
  unit_type: string;
  size_sqm: number;
  property_name: string;
  suburb: string;
  city: string;
  tenant_name: string;
  tenant_email: string;
  tenant_phone: string;
  landlord_name: string;
  landlord_entity: string;
  lease_type: string;
  start_date: string;
  end_date: string;
  monthly_rent: number;
  escalation_pct: number;
  due_day: number;
  deposit_principal: number;
  deposit_interest_rate: number;
  deposit_interest_accrued: number;
  trust_account_ref: string;
  status: 'Active' | 'Expiring Soon' | 'Renewal Offered' | 'Notice Given' | 'Ended';
  renewal_proposed_rent: number | null;
  renewal_proposed_end_date: string | null;
  special_conditions: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  lease_id: number;
  lease_code: string;
  tenant_id: number;
  landlord_id: number;
  unit_number: string;
  property_name: string;
  suburb: string;
  tenant_name: string;
  tenant_email: string;
  billing_period: string;
  issue_date: string;
  due_date: string;
  rent_amount: number;
  utilities_electricity: number;
  utilities_water: number;
  utilities_refuse_sewerage: number;
  other_charges: number;
  other_description: string;
  total_amount: number;
  amount_paid: number;
  status: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';
  arrears_stage: 'None' | 'Friendly Reminder Sent' | '7-Day Demand Sent' | '20-Day CPA Breach Notice';
}

export interface Payment {
  id: number;
  invoice_id: number;
  tenant_id: number;
  amount: number;
  payment_date: string;
  method: string;
  reference: string;
  recorded_by: string;
}

export interface LandlordStatement {
  id: number;
  statement_number: string;
  landlord_id: number;
  landlord_name: string;
  entity_name: string;
  bank_name: string;
  bank_account_masked: string;
  commission_pct: number;
  billing_period: string;
  gross_collected: number;
  management_fee_excl_vat: number;
  vat_on_fee: number;
  maintenance_deductions: number;
  municipal_levy_deductions: number;
  net_payout: number;
  status: 'Pending Payout' | 'Paid Out';
  payout_date: string;
  payout_reference: string;
  notes: string;
}

export interface Contractor {
  id: number;
  company_name: string;
  contact_person: string;
  trade: string;
  phone: string;
  email: string;
  callout_fee: number;
  rating: number;
  verified_insured: number;
}

export interface MaintenanceTicket {
  id: number;
  ticket_code: string;
  unit_id: number;
  property_id: number;
  unit_number: string;
  property_name: string;
  landlord_id: number;
  landlord_name: string;
  maintenance_auto_approve_limit: number;
  tenant_id: number | null;
  tenant_name: string | null;
  tenant_phone: string | null;
  contractor_id: number | null;
  contractor_name: string | null;
  contractor_contact: string | null;
  contractor_phone: string | null;
  contractor_trade: string | null;
  title: string;
  description: string;
  category: string;
  priority: 'Emergency' | 'High' | 'Medium' | 'Low';
  status: 'Reported' | 'Awaiting Quote' | 'Pending Landlord Approval' | 'Approved & Scheduled' | 'In Progress' | 'Completed';
  quoted_amount: number | null;
  quote_description: string;
  landlord_approval_status: 'Not Required' | 'Pending' | 'Approved' | 'Declined';
  landlord_notes: string;
  final_cost: number | null;
  cost_responsibility: string;
  scheduled_date: string;
  access_instructions: string;
  created_at: string;
  completed_at: string;
}

export interface InspectionItem {
  id: number;
  inspection_id: number;
  room_area: string;
  condition: 'Excellent' | 'Good' | 'Fair (Wear & Tear)' | 'Damaged / Action Needed';
  agent_notes: string;
  tenant_notes: string;
  estimated_repair_cost: number;
  responsibility: string;
}

export interface Inspection {
  id: number;
  unit_id: number;
  lease_id: number | null;
  lease_code: string | null;
  unit_number: string;
  property_name: string;
  suburb: string;
  city: string;
  tenant_name: string | null;
  landlord_name: string;
  inspection_type: 'Ingoing' | 'Interim' | 'Outgoing';
  scheduled_date: string;
  completed_date: string;
  status: 'Scheduled' | 'In Progress' | 'Awaiting Tenant Sign-Off' | 'Completed & Signed';
  overall_summary: string;
  agent_signed: number;
  tenant_signed: number;
  tenant_overall_comment: string;
  estimated_deposit_deduction: number;
  items: InspectionItem[];
}

export interface Message {
  id: number;
  thread_subject: string;
  participant_user_id: number;
  participant_name: string;
  participant_role: UserRole;
  sender_user_id: number;
  sender_name: string;
  sender_role: UserRole;
  property_id: number | null;
  property_name: string | null;
  body: string;
  is_read_by_agent: number;
  is_read_by_participant: number;
  created_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: 'All' | 'Tenants' | 'Landlords';
  property_id: number | null;
  property_name: string | null;
  priority: string;
  created_at: string;
}

export interface VaultDocument {
  id: number;
  title: string;
  category: string;
  property_id: number | null;
  property_name: string | null;
  lease_id: number | null;
  lease_code: string | null;
  owner_user_id: number | null;
  visibility: 'agent_only' | 'landlord' | 'tenant' | 'both';
  file_name: string;
  file_size: string;
  summary_content: string;
  uploaded_at: string;
}
