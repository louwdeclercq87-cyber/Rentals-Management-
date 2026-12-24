import type { DatabaseSync } from 'node:sqlite';

export function createSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('agency', 'agent', 'landlord', 'tenant')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL DEFAULT 'demo123',
      phone TEXT NOT NULL DEFAULT '',
      id_or_reg_number TEXT NOT NULL DEFAULT '',
      fica_status TEXT NOT NULL DEFAULT 'Verified',
      avatar_initials TEXT NOT NULL DEFAULT 'PP',
      entity_name TEXT NOT NULL DEFAULT '',
      tax_reference TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL DEFAULT '',
      bank_account_masked TEXT NOT NULL DEFAULT '',
      commission_pct REAL NOT NULL DEFAULT 8.0,
      maintenance_auto_approve_limit REAL NOT NULL DEFAULT 2500.0,
      employer_or_business TEXT NOT NULL DEFAULT '',
      monthly_net_income REAL NOT NULL DEFAULT 0,
      emergency_contact_name TEXT NOT NULL DEFAULT '',
      emergency_contact_phone TEXT NOT NULL DEFAULT '',
      branch TEXT NOT NULL DEFAULT 'Cape Town',
      agent_split_pct REAL NOT NULL DEFAULT 60.0,
      monthly_target REAL NOT NULL DEFAULT 15000.0,
      ffc_expiry_date TEXT NOT NULL DEFAULT '2026-12-31',
      agency_id INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agency_settings (
      id INTEGER PRIMARY KEY,
      agency_name TEXT NOT NULL DEFAULT 'PropPulse Property Management (Pty) Ltd',
      trading_as TEXT NOT NULL DEFAULT 'PropPulse SA',
      ppra_ffc_number TEXT NOT NULL DEFAULT 'FFC-2026-88412',
      ppra_ffc_expiry TEXT NOT NULL DEFAULT '2026-12-31',
      vat_number TEXT NOT NULL DEFAULT '4091827364',
      trust_bank_name TEXT NOT NULL DEFAULT 'First National Bank (FNB)',
      trust_account_number TEXT NOT NULL DEFAULT '6289-4410-7741 (Sec 54 Trust)',
      default_commission_pct REAL NOT NULL DEFAULT 8.5,
      default_escalation_pct REAL NOT NULL DEFAULT 8.0,
      default_auto_approve_limit REAL NOT NULL DEFAULT 2500.0,
      headquarters TEXT NOT NULL DEFAULT 'Cape Town & Johannesburg',
      principal_email TEXT NOT NULL DEFAULT 'pieter@proppulse.co.za',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      landlord_id INTEGER NOT NULL REFERENCES users(id),
      assigned_agent_id INTEGER REFERENCES users(id),
      agency_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Residential', 'Commercial', 'Mixed-Use')),
      street_address TEXT NOT NULL,
      suburb TEXT NOT NULL,
      city TEXT NOT NULL,
      province TEXT NOT NULL,
      postal_code TEXT NOT NULL DEFAULT '',
      municipal_account_ref TEXT NOT NULL DEFAULT '',
      body_corporate_name TEXT NOT NULL DEFAULT '',
      monthly_levy_estimate REAL NOT NULL DEFAULT 0,
      commission_pct REAL NOT NULL DEFAULT 8.0,
      access_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_number TEXT NOT NULL,
      unit_type TEXT NOT NULL CHECK(unit_type IN ('Apartment', 'Townhouse', 'Freehold House', 'Commercial Retail', 'Commercial Office')),
      bedrooms INTEGER NOT NULL DEFAULT 0,
      bathrooms REAL NOT NULL DEFAULT 1,
      parking_bays INTEGER NOT NULL DEFAULT 1,
      size_sqm INTEGER NOT NULL DEFAULT 60,
      market_rent REAL NOT NULL,
      deposit_required REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Vacant' CHECK(status IN ('Occupied', 'Vacant', 'Under Application', 'Maintenance')),
      electricity_type TEXT NOT NULL DEFAULT 'Prepaid Meter',
      water_type TEXT NOT NULL DEFAULT 'Municipal Billed',
      listing_headline TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS compliance_certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      cert_type TEXT NOT NULL CHECK(cert_type IN ('Electrical COC', 'Gas COC', 'Water/Plumbing COC', 'Beetle/Entomologist', 'Fire Safety COC')),
      certificate_number TEXT NOT NULL,
      issued_by TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Valid' CHECK(status IN ('Valid', 'Expiring Soon', 'Expired')),
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      viewing_id INTEGER REFERENCES property_viewings(id) ON DELETE SET NULL,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      applicant_phone TEXT NOT NULL,
      id_number TEXT NOT NULL DEFAULT '',
      employer_name TEXT NOT NULL DEFAULT '',
      net_monthly_income REAL NOT NULL DEFAULT 0,
      credit_score INTEGER NOT NULL DEFAULT 650,
      fica_complete INTEGER NOT NULL DEFAULT 0,
      viewing_date TEXT NOT NULL DEFAULT '',
      desired_move_in TEXT NOT NULL DEFAULT '',
      proposed_lease_months INTEGER NOT NULL DEFAULT 12,
      stage TEXT NOT NULL DEFAULT 'New Inquiry' CHECK(stage IN ('New Inquiry', 'Viewing Scheduled', 'FICA & Credit Vetting', 'Landlord Review', 'Approved', 'Onboarded', 'Declined')),
      agent_notes TEXT NOT NULL DEFAULT '',
      landlord_recommendation TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lease_code TEXT NOT NULL UNIQUE,
      unit_id INTEGER NOT NULL REFERENCES units(id),
      tenant_id INTEGER NOT NULL REFERENCES users(id),
      landlord_id INTEGER NOT NULL REFERENCES users(id),
      lease_type TEXT NOT NULL DEFAULT 'Fixed Term (CPA)' CHECK(lease_type IN ('Fixed Term (CPA)', 'Month-to-Month', 'Commercial Lease')),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      monthly_rent REAL NOT NULL,
      escalation_pct REAL NOT NULL DEFAULT 8.0,
      due_day INTEGER NOT NULL DEFAULT 1,
      deposit_principal REAL NOT NULL,
      deposit_interest_rate REAL NOT NULL DEFAULT 6.25,
      deposit_interest_accrued REAL NOT NULL DEFAULT 0,
      deposit_interest_last_accrued_period TEXT NOT NULL DEFAULT '',
      trust_account_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Expiring Soon', 'Renewal Offered', 'Notice Given', 'Ended')),
      renewal_proposed_rent REAL,
      renewal_proposed_end_date TEXT,
      special_conditions TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      lease_id INTEGER NOT NULL REFERENCES leases(id),
      tenant_id INTEGER NOT NULL REFERENCES users(id),
      billing_period TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      rent_amount REAL NOT NULL DEFAULT 0,
      utilities_electricity REAL NOT NULL DEFAULT 0,
      utilities_water REAL NOT NULL DEFAULT 0,
      utilities_refuse_sewerage REAL NOT NULL DEFAULT 0,
      other_charges REAL NOT NULL DEFAULT 0,
      other_description TEXT NOT NULL DEFAULT '',
      total_amount REAL NOT NULL,
      amount_paid REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Unpaid' CHECK(status IN ('Paid', 'Partially Paid', 'Unpaid', 'Overdue')),
      arrears_stage TEXT NOT NULL DEFAULT 'None' CHECK(arrears_stage IN ('None', 'Friendly Reminder Sent', '7-Day Demand Sent', '20-Day CPA Breach Notice'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id),
      tenant_id INTEGER NOT NULL REFERENCES users(id),
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'EFT',
      reference TEXT NOT NULL,
      recorded_by TEXT NOT NULL DEFAULT 'Agent'
    );

    CREATE TABLE IF NOT EXISTS landlord_statements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      statement_number TEXT NOT NULL UNIQUE,
      landlord_id INTEGER NOT NULL REFERENCES users(id),
      billing_period TEXT NOT NULL,
      gross_collected REAL NOT NULL DEFAULT 0,
      management_fee_excl_vat REAL NOT NULL DEFAULT 0,
      vat_on_fee REAL NOT NULL DEFAULT 0,
      maintenance_deductions REAL NOT NULL DEFAULT 0,
      municipal_levy_deductions REAL NOT NULL DEFAULT 0,
      net_payout REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending Payout' CHECK(status IN ('Pending Payout', 'Paid Out')),
      payout_date TEXT NOT NULL DEFAULT '',
      payout_reference TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS contractors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agency_id INTEGER NOT NULL DEFAULT 1,
      company_name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      trade TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      callout_fee REAL NOT NULL DEFAULT 550,
      rating REAL NOT NULL DEFAULT 4.8,
      verified_insured INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS maintenance_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT NOT NULL UNIQUE,
      unit_id INTEGER NOT NULL REFERENCES units(id),
      tenant_id INTEGER REFERENCES users(id),
      contractor_id INTEGER REFERENCES contractors(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Emergency', 'High', 'Medium', 'Low')),
      status TEXT NOT NULL DEFAULT 'Reported' CHECK(status IN ('Reported', 'Awaiting Quote', 'Pending Landlord Approval', 'Approved & Scheduled', 'In Progress', 'Completed')),
      quoted_amount REAL,
      quote_description TEXT NOT NULL DEFAULT '',
      landlord_approval_status TEXT NOT NULL DEFAULT 'Not Required' CHECK(landlord_approval_status IN ('Not Required', 'Pending', 'Approved', 'Declined')),
      landlord_notes TEXT NOT NULL DEFAULT '',
      final_cost REAL,
      cost_responsibility TEXT NOT NULL DEFAULT 'Landlord' CHECK(cost_responsibility IN ('Landlord', 'Tenant', 'Body Corporate / Warranty')),
      scheduled_date TEXT NOT NULL DEFAULT '',
      access_instructions TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit_id INTEGER NOT NULL REFERENCES units(id),
      lease_id INTEGER REFERENCES leases(id),
      inspection_type TEXT NOT NULL CHECK(inspection_type IN ('Ingoing', 'Interim', 'Outgoing')),
      scheduled_date TEXT NOT NULL,
      completed_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN ('Scheduled', 'In Progress', 'Awaiting Tenant Sign-Off', 'Completed & Signed')),
      overall_summary TEXT NOT NULL DEFAULT '',
      agent_signed INTEGER NOT NULL DEFAULT 0,
      tenant_signed INTEGER NOT NULL DEFAULT 0,
      tenant_overall_comment TEXT NOT NULL DEFAULT '',
      estimated_deposit_deduction REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inspection_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_id INTEGER NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
      room_area TEXT NOT NULL,
      condition TEXT NOT NULL DEFAULT 'Good' CHECK(condition IN ('Excellent', 'Good', 'Fair (Wear & Tear)', 'Damaged / Action Needed')),
      agent_notes TEXT NOT NULL DEFAULT '',
      tenant_notes TEXT NOT NULL DEFAULT '',
      estimated_repair_cost REAL NOT NULL DEFAULT 0,
      responsibility TEXT NOT NULL DEFAULT 'None'
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_subject TEXT NOT NULL,
      participant_user_id INTEGER NOT NULL REFERENCES users(id),
      sender_user_id INTEGER NOT NULL REFERENCES users(id),
      property_id INTEGER REFERENCES properties(id),
      body TEXT NOT NULL,
      is_read_by_agent INTEGER NOT NULL DEFAULT 0,
      is_read_by_participant INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'All' CHECK(audience IN ('All', 'Tenants', 'Landlords')),
      property_id INTEGER REFERENCES properties(id),
      priority TEXT NOT NULL DEFAULT 'Normal',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      property_id INTEGER REFERENCES properties(id),
      lease_id INTEGER REFERENCES leases(id),
      owner_user_id INTEGER REFERENCES users(id),
      visibility TEXT NOT NULL DEFAULT 'both' CHECK(visibility IN ('agent_only', 'landlord', 'tenant', 'both')),
      file_name TEXT NOT NULL,
      file_size TEXT NOT NULL,
      summary_content TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'Property24',
      status TEXT NOT NULL DEFAULT 'New Lead' CHECK(status IN ('New Lead', 'Contacted', 'Viewing Scheduled', 'Shown Property', 'Application Sent', 'Converted', 'Cold / Lost')),
      temperature TEXT NOT NULL DEFAULT 'Warm' CHECK(temperature IN ('Hot', 'Warm', 'Cold')),
      budget_min REAL NOT NULL DEFAULT 0,
      budget_max REAL NOT NULL DEFAULT 0,
      preferred_area TEXT NOT NULL DEFAULT '',
      desired_move_in TEXT NOT NULL DEFAULT '',
      preferred_unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      agency_id INTEGER NOT NULL DEFAULT 1,
      next_follow_up TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_viewings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
      prospect_name TEXT NOT NULL DEFAULT '',
      prospect_phone TEXT NOT NULL DEFAULT '',
      prospect_email TEXT NOT NULL DEFAULT '',
      prospect_source TEXT NOT NULL DEFAULT 'Property24',
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      agent_name TEXT NOT NULL DEFAULT 'Annelize van der Merwe',
      viewing_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN ('Scheduled', 'Attended', 'No-Show', 'Cancelled', 'Rescheduled')),
      interest_level TEXT NOT NULL DEFAULT 'Pending' CHECK(interest_level IN ('Hot', 'Warm', 'Cold', 'Lukewarm', 'Not Interested', 'Pending')),
      feedback TEXT NOT NULL DEFAULT '',
      follow_up_action TEXT NOT NULL DEFAULT '',
      application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL UNIQUE CHECK(platform IN ('Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'WhatsApp Business', 'Property24')),
      handle TEXT NOT NULL DEFAULT '',
      page_name TEXT NOT NULL DEFAULT '',
      profile_url TEXT NOT NULL DEFAULT '',
      followers_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Disconnected' CHECK(status IN ('Connected', 'Disconnected')),
      connected_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS marketing_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      caption TEXT NOT NULL,
      hashtags TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT 'Book a Viewing',
      platforms_json TEXT NOT NULL DEFAULT '["Instagram","Facebook"]',
      banner_theme TEXT NOT NULL DEFAULT 'emerald',
      status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft', 'Scheduled', 'Published')),
      scheduled_for TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      reach_count INTEGER NOT NULL DEFAULT 0,
      clicks_count INTEGER NOT NULL DEFAULT 0,
      inquiries_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT 'Annelize van der Merwe',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_work_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      agent_name TEXT NOT NULL DEFAULT 'Annelize van der Merwe',
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      work_type TEXT NOT NULL DEFAULT 'Property Viewing',
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      outcome TEXT NOT NULL DEFAULT '',
      hours_spent REAL NOT NULL DEFAULT 1.0,
      work_date TEXT NOT NULL,
      visible_to_landlord INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_share_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      created_by_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_by_name TEXT NOT NULL DEFAULT 'Annelize van der Merwe',
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL DEFAULT '',
      recipient_phone TEXT NOT NULL DEFAULT '',
      custom_message TEXT NOT NULL DEFAULT '',
      required_docs_json TEXT NOT NULL DEFAULT '["Certified South African ID / Passport","3 Months Latest Bank Statements","3 Months Latest Payslips / Proof of Income","Proof of Current Residential Address (FICA)","Signed TPN Credit Check Consent Form"]',
      clicks_count INTEGER NOT NULL DEFAULT 0,
      registrations_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prospect_doc_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      share_link_id INTEGER NOT NULL REFERENCES property_share_links(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      doc_name TEXT NOT NULL,
      file_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN ('Submitted', 'Verified', 'Rejected')),
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(share_link_id, user_id, doc_name)
    );

    CREATE TABLE IF NOT EXISTS agent_personal_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_by_agent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT NOT NULL CHECK(target_role IN ('tenant', 'landlord')),
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Personal Form',
      file_name TEXT NOT NULL DEFAULT '',
      file_size TEXT NOT NULL DEFAULT '120 KB',
      form_content TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      google_drive_url TEXT NOT NULL DEFAULT '',
      google_drive_file_id TEXT NOT NULL DEFAULT '',
      google_drive_synced_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agency_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uploaded_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      uploaded_by_name TEXT NOT NULL DEFAULT 'Pieter van Zyl',
      agency_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Lease & Mandate',
      audience TEXT NOT NULL DEFAULT 'All Agents',
      version TEXT NOT NULL DEFAULT 'v1.0',
      file_name TEXT NOT NULL DEFAULT '',
      file_size TEXT NOT NULL DEFAULT '185 KB',
      description TEXT NOT NULL DEFAULT '',
      form_content TEXT NOT NULL DEFAULT '',
      is_mandatory INTEGER NOT NULL DEFAULT 0,
      download_count INTEGER NOT NULL DEFAULT 0,
      google_drive_url TEXT NOT NULL DEFAULT '',
      google_drive_file_id TEXT NOT NULL DEFAULT '',
      google_drive_synced_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS google_drive_connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope TEXT NOT NULL CHECK(scope IN ('personal', 'agency')),
      owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_email TEXT NOT NULL DEFAULT '',
      folder_name TEXT NOT NULL DEFAULT '',
      folder_url TEXT NOT NULL DEFAULT '',
      folder_id TEXT NOT NULL DEFAULT '',
      oauth_client_id TEXT NOT NULL DEFAULT '',
      auto_sync INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Connected' CHECK(status IN ('Connected', 'Disconnected')),
      connected_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_synced_at TEXT NOT NULL DEFAULT '',
      UNIQUE(scope, owner_user_id)
    );

    CREATE TABLE IF NOT EXISTS landlord_onboarding_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      landlord_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      form_key TEXT NOT NULL,
      form_title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL DEFAULT '',
      reference_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Submitted', 'Verified', 'Rejected')),
      verified_by_name TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT NOT NULL DEFAULT '',
      submitted_at TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT '',
      UNIQUE(landlord_id, form_key)
    );

    CREATE TABLE IF NOT EXISTS tenant_onboarding_forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      form_key TEXT NOT NULL,
      form_title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL DEFAULT '',
      reference_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Submitted', 'Verified', 'Rejected')),
      verified_by_name TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT NOT NULL DEFAULT '',
      submitted_at TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT '',
      UNIQUE(tenant_id, form_key)
    );

    CREATE TABLE IF NOT EXISTS agent_invitations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      agency_id INTEGER NOT NULL DEFAULT 1,
      invited_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      invited_by_name TEXT NOT NULL DEFAULT '',
      agent_name TEXT NOT NULL,
      agent_email TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT '',
      agent_split_pct REAL NOT NULL DEFAULT 60.0,
      monthly_target REAL NOT NULL DEFAULT 15000.0,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Revoked')),
      accepted_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      accepted_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS maintenance_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES maintenance_tickets(id) ON DELETE CASCADE,
      contractor_id INTEGER REFERENCES contractors(id) ON DELETE SET NULL,
      contractor_name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      lead_time_days INTEGER NOT NULL DEFAULT 2,
      scope_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agency_id INTEGER NOT NULL DEFAULT 1,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL DEFAULT 'System',
      actor_role TEXT NOT NULL DEFAULT 'agent',
      category TEXT NOT NULL DEFAULT 'Operations',
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
