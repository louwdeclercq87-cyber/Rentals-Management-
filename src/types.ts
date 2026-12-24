export type UserRole = 'agency' | 'agent' | 'landlord' | 'tenant';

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
  branch?: string;
  agency_id?: number;
  property_count: number;
  active_unit_label: string | null;
  onboarding_verified?: number | boolean;
}

export interface AgencySummary {
  id: number;
  agency_name: string;
  trading_as: string;
  headquarters: string;
  principal_email: string;
  agent_count: number;
  property_count: number;
}

export interface PortalBadges {
  unreadMessages: number;
  pendingMaintenanceApprovals: number;
  unpaidInvoices: number;
  unsignedInspections: number;
  pendingApplications: number;
  activeLeads?: number;
  upcomingViewings?: number;
  pendingLandlordVerifications?: number;
  pendingTenantVerifications?: number;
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
  lead_id?: number | null;
  viewing_id?: number | null;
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
  linked_viewing_date?: string | null;
  viewing_status?: string | null;
  viewing_interest_level?: string | null;
  viewing_feedback?: string | null;
  viewing_agent_name?: string | null;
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
  quotes?: MaintenanceQuote[];
}

export interface MaintenanceQuote {
  id: number;
  ticket_id: number;
  contractor_id: number | null;
  contractor_name: string;
  amount: number;
  lead_time_days: number;
  scope_notes: string;
  status: 'Pending' | 'Accepted' | 'Declined';
  created_at: string;
}

export interface ActivityLogItem {
  id: number;
  agency_id: number;
  actor_user_id: number | null;
  actor_name: string;
  actor_role: string;
  category: string;
  title: string;
  detail: string;
  created_at: string;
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
  ingoing_baseline?: InspectionItem[];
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

export interface LeadViewingBrief {
  id: number;
  label: string;
  viewing_date: string;
  status: string;
  interest_level: string;
  application_id?: number | null;
  application_stage?: string | null;
}

export interface Lead {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  source: string;
  status: 'New Lead' | 'Contacted' | 'Viewing Scheduled' | 'Shown Property' | 'Application Sent' | 'Converted' | 'Cold / Lost';
  temperature: 'Hot' | 'Warm' | 'Cold';
  budget_min: number;
  budget_max: number;
  preferred_area: string;
  desired_move_in: string;
  preferred_unit_id: number | null;
  preferred_unit_number: string | null;
  preferred_unit_rent: number | null;
  preferred_property_id: number | null;
  preferred_property_name: string | null;
  next_follow_up: string;
  notes: string;
  created_at: string;
  attended_viewings_count: number;
  total_viewings_count: number;
  last_shown_date: string | null;
  docs_submitted_count?: number;
  linked_application_id?: number | null;
  linked_application_stage?: string | null;
  viewings: LeadViewingBrief[];
}

export interface PropertyViewing {
  id: number;
  lead_id: number | null;
  application_id?: number | null;
  linked_application_id?: number | null;
  application_stage?: string | null;
  application_credit_score?: number | null;
  lead_name: string;
  lead_phone: string;
  lead_email: string;
  lead_status: string;
  lead_temperature?: 'Hot' | 'Warm' | 'Cold';
  lead_source: string;
  is_linked_lead?: number;
  property_id: number;
  property_name: string;
  street_address?: string;
  suburb: string;
  city: string;
  unit_id: number | null;
  unit_number: string | null;
  unit_type: string | null;
  market_rent: number | null;
  agent_name: string;
  viewing_date: string;
  status: 'Scheduled' | 'Attended' | 'No-Show' | 'Cancelled' | 'Rescheduled';
  interest_level: 'Hot' | 'Warm' | 'Cold' | 'Lukewarm' | 'Not Interested' | 'Pending';
  feedback: string;
  follow_up_action: string;
  created_at: string;
}


export interface AgencySettings {
  id: number;
  agency_name: string;
  trading_as: string;
  ppra_ffc_number: string;
  ppra_ffc_expiry: string;
  vat_number: string;
  trust_bank_name: string;
  trust_account_number: string;
  default_commission_pct: number;
  default_escalation_pct: number;
  default_auto_approve_limit: number;
  headquarters: string;
  principal_email: string;
  updated_at: string;
}

export interface AgencyAgentMetric {
  id: number;
  name: string;
  email: string;
  phone: string;
  ffc_number: string;
  avatar_initials: string;
  branch: string;
  agent_split_pct: number;
  monthly_target: number;
  ffc_expiry_date: string;
  property_count: number;
  unit_count: number;
  occupied_units: number;
  managed_rent_roll: number;
  gross_monthly_commission: number;
  agent_payout: number;
  agency_retained: number;
  target_attainment_pct: number;
  showings_completed: number;
}

export interface AgencyOverviewData {
  settings: AgencySettings;
  kpis: {
    totalProperties: number;
    totalUnits: number;
    occupiedUnits: number;
    occupancyRate: number;
    landlordCount: number;
    tenantCount: number;
    activeAgentCount: number;
    activeRentRoll: number;
    decBilled: number;
    decCollected: number;
    collectionRate: number;
    arrearsTotal: number;
    trustPrincipal: number;
    trustInterest: number;
    trustTotal: number;
    decCommissionExclVat: number;
    decCommissionVat: number;
    decCommissionInclVat: number;
    projectedAgentPayouts: number;
    projectedAgencyRetained: number;
  };
  revenueTrend: Array<{
    period: string;
    gross_collected: number;
    agency_fee_excl_vat: number;
    agency_fee_incl_vat: number;
    landlord_payouts: number;
  }>;
  agents: AgencyAgentMetric[];
  properties: Array<{
    id: number;
    name: string;
    category: string;
    suburb: string;
    city: string;
    province: string;
    commission_pct: number;
    assigned_agent_id: number | null;
    landlord_name: string;
    landlord_entity: string;
    assigned_agent_name: string | null;
    assigned_agent_branch: string | null;
    total_units: number;
    occupied_units: number;
    rent_roll: number;
  }>;
  trustLedger: Array<{
    id: number;
    lease_code: string;
    trust_account_ref: string;
    deposit_principal: number;
    deposit_interest_rate: number;
    deposit_interest_accrued: number;
    start_date: string;
    end_date: string;
    status: string;
    unit_number: string;
    property_name: string;
    tenant_name: string;
    landlord_name: string;
  }>;
  cocRisks: Array<{
    id: number;
    cert_type: string;
    certificate_number: string;
    expiry_date: string;
    status: string;
    property_name: string;
    city: string;
  }>;
  ffcRisks: Array<{
    agent_id: number;
    agent_name: string;
    ffc_number: string;
    ffc_expiry_date: string;
    branch: string;
  }>;
  leadStats: {
    total_leads: number;
    hot_leads: number;
    cold_leads: number;
    upcoming_viewings: number;
    completed_viewings: number;
  };
}

export interface SocialAccount {
  id: number;
  platform: 'Instagram' | 'Facebook' | 'LinkedIn' | 'TikTok' | 'WhatsApp Business' | 'Property24';
  handle: string;
  page_name: string;
  profile_url: string;
  followers_count: number;
  status: 'Connected' | 'Disconnected';
  connected_at: string;
}

export interface MarketingPost {
  id: number;
  property_id: number;
  unit_id: number | null;
  property_name: string;
  suburb: string;
  city: string;
  property_category: string;
  unit_number: string | null;
  unit_type: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parking_bays: number | null;
  size_sqm: number | null;
  market_rent: number | null;
  unit_status: string | null;
  title: string;
  caption: string;
  hashtags: string;
  cta_label: string;
  platforms: string[];
  banner_theme: 'emerald' | 'indigo' | 'amber' | 'slate';
  status: 'Draft' | 'Scheduled' | 'Published';
  scheduled_for: string;
  published_at: string;
  reach_count: number;
  clicks_count: number;
  inquiries_count: number;
  created_by: string;
  created_at: string;
}

export interface AgentWorkLog {
  id: number;
  agent_id: number | null;
  agent_name: string;
  property_id: number | null;
  property_name: string | null;
  suburb: string | null;
  city: string | null;
  landlord_id: number | null;
  landlord_name: string | null;
  landlord_entity: string | null;
  unit_id: number | null;
  unit_number: string | null;
  work_type: string;
  title: string;
  description: string;
  outcome: string;
  hours_spent: number;
  work_date: string;
  visible_to_landlord: number;
  featured: number;
  created_at: string;
}

export interface PropertyShareLink {
  id: number;
  token: string;
  property_id: number;
  property_name: string;
  suburb: string;
  city: string;
  street_address: string;
  unit_id: number | null;
  unit_number: string | null;
  unit_type: string | null;
  market_rent: number | null;
  created_by_name: string;
  recipient_name: string;
  recipient_email: string;
  recipient_phone: string;
  custom_message: string;
  required_docs: string[];
  clicks_count: number;
  registrations_count: number;
  created_at: string;
}

export interface AgentPersonalForm {
  id: number;
  created_by_agent_id: number;
  target_user_id: number;
  target_role: 'tenant' | 'landlord';
  target_user_name: string;
  target_user_email: string;
  target_user_phone: string;
  target_entity_name: string;
  title: string;
  category: string;
  file_name: string;
  file_size: string;
  form_content: string;
  tags: string;
  google_drive_url?: string;
  google_drive_file_id?: string;
  google_drive_synced_at?: string;
  created_at: string;
}

export interface AgencyForm {
  id: number;
  uploaded_by_user_id: number;
  uploaded_by_name: string;
  title: string;
  category: string;
  audience: string;
  version: string;
  file_name: string;
  file_size: string;
  description: string;
  form_content: string;
  is_mandatory: number;
  download_count: number;
  google_drive_url?: string;
  google_drive_file_id?: string;
  google_drive_synced_at?: string;
  created_at: string;
}

export interface GoogleDriveConnection {
  id: number;
  scope: 'personal' | 'agency';
  owner_user_id: number;
  account_email: string;
  folder_name: string;
  folder_url: string;
  folder_id: string;
  oauth_client_id: string;
  auto_sync: number;
  status: 'Connected' | 'Disconnected';
  connected_at: string;
  last_synced_at: string;
}
