// Auto-generated Vercel serverless bundle — do not edit directly

// server/app.ts
import express from "express";

// server/db.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// server/schema.ts
function createSchema(db) {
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

// server/seed.ts
function seedDatabase(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
      employer_or_business, monthly_net_income, emergency_contact_name, emergency_contact_phone
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const agentId = Number(insertUser.run(
    "agent",
    "Annelize van der Merwe",
    "annelize@proppulse.co.za",
    "demo123",
    "+27 82 555 0101",
    "FFC-2026-88412",
    "Verified",
    "AV",
    "PropPulse Property Management (Pty) Ltd",
    "9045123456",
    "FNB Trust Account",
    "**** 7741",
    8.5,
    2500,
    "PropPulse Agency",
    0,
    "Compliance Desk",
    "+27 21 440 9900"
  ).lastInsertRowid);
  const hendrikId = Number(insertUser.run(
    "landlord",
    "Hendrik Botha",
    "hendrik@bothatrust.co.za",
    "demo123",
    "+27 83 412 8820",
    "IT 4421/2018",
    "Verified",
    "HB",
    "Botha Property Trust",
    "9188234112",
    "First National Bank",
    "**** 4490",
    8.5,
    2500,
    "Botha Family Holdings",
    0,
    "Marelize Botha",
    "+27 83 412 8821"
  ).lastInsertRowid);
  const nalediId = Number(insertUser.run(
    "landlord",
    "Naledi Khumalo",
    "naledi@khumaloinvest.co.za",
    "demo123",
    "+27 82 771 3340",
    "2019/482109/07",
    "Verified",
    "NK",
    "Khumalo Urban Investments (Pty) Ltd",
    "9422887123",
    "Standard Bank",
    "**** 9182",
    8,
    3e3,
    "Khumalo Capital Group",
    0,
    "Tshepo Khumalo",
    "+27 82 771 3341"
  ).lastInsertRowid);
  const liamId = Number(insertUser.run(
    "tenant",
    "Liam O'Connor",
    "liam.oconnor@atlanticdev.co.za",
    "demo123",
    "+27 72 301 9912",
    "9104155182083",
    "Verified",
    "LO",
    "",
    "",
    "Nedbank",
    "**** 3310",
    0,
    0,
    "Atlantic Cloud Systems (Lead Architect)",
    72e3,
    "Sinead O\u2019Connor",
    "+27 72 301 9915"
  ).lastInsertRowid);
  const thandiweId = Number(insertUser.run(
    "tenant",
    "Thandiwe Mokoena",
    "thandiwe@mokoenamed.co.za",
    "demo123",
    "+27 84 612 4409",
    "8809220481087",
    "Verified",
    "TM",
    "",
    "",
    "Investec",
    "**** 6021",
    0,
    0,
    "Sandton Morningside Specialist Practice",
    95e3,
    "Bongani Mokoena",
    "+27 84 612 4410"
  ).lastInsertRowid);
  const dawidId = Number(insertUser.run(
    "tenant",
    "Dawid & Annette Smit",
    "dawid.smit@gmail.com",
    "demo123",
    "+27 79 884 1205",
    "8605145182084",
    "Verified",
    "DS",
    "",
    "",
    "Absa",
    "**** 1184",
    0,
    0,
    "Cape Logistics Group (Operations Manager)",
    76e3,
    "Annette Smit",
    "+27 79 884 1206"
  ).lastInsertRowid);
  const siphoId = Number(insertUser.run(
    "tenant",
    "Sipho Ndlovu",
    "sipho.ndlovu@finbridge.co.za",
    "demo123",
    "+27 71 540 7788",
    "9002115642081",
    "Verified",
    "SN",
    "",
    "",
    "Capitec",
    "**** 8823",
    0,
    0,
    "FinBridge Advisory (Senior Analyst)",
    78e3,
    "Zanele Ndlovu",
    "+27 71 540 7789"
  ).lastInsertRowid);
  const priyaId = Number(insertUser.run(
    "tenant",
    "Priya Naidoo",
    "priya.naidoo@uctmed.ac.za",
    "demo123",
    "+27 82 901 6621",
    "9307180823089",
    "Verified",
    "PN",
    "",
    "",
    "FNB",
    "**** 5509",
    0,
    0,
    "Groote Schuur Research Unit",
    64e3,
    "Kuben Naidoo",
    "+27 82 901 6622"
  ).lastInsertRowid);
  const johanId = Number(insertUser.run(
    "tenant",
    "Johan & Carla Steyn",
    "johan.steyn@outlook.co.za",
    "demo123",
    "+27 83 221 7740",
    "8908115422083",
    "Verified",
    "JS",
    "",
    "",
    "FNB",
    "**** 2044",
    0,
    0,
    "Steyn Civil Engineering (Senior Engineer)",
    84e3,
    "Carla Steyn",
    "+27 83 221 7741"
  ).lastInsertRowid);
  const insertProp = db.prepare(`
    INSERT INTO properties (
      landlord_id, name, category, street_address, suburb, city, province, postal_code,
      municipal_account_ref, body_corporate_name, monthly_levy_estimate, commission_pct, access_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const bayviewId = Number(insertProp.run(
    hendrikId,
    "Bayview Terraces",
    "Residential",
    "48 Beach Road",
    "Sea Point",
    "Cape Town",
    "Western Cape",
    "8005",
    "CCT-10492811",
    "Bayview Body Corporate (SS 214/2014)",
    3450,
    8.5,
    "Security tag at front desk; caretaker Petrus (+27 73 111 2200) holds master riser keys."
  ).lastInsertRowid);
  const foundryId = Number(insertProp.run(
    hendrikId,
    "Foundry Residential Lofts",
    "Residential",
    "118 Albert Road",
    "Woodstock",
    "Cape Town",
    "Western Cape",
    "7925",
    "CCT-20938110",
    "Foundry Lofts Body Corporate",
    3800,
    8.5,
    "24/7 security gate; underground residential parking access via Barron Street."
  ).lastInsertRowid);
  const oakwoodId = Number(insertProp.run(
    nalediId,
    "Oakwood Estate",
    "Residential",
    "14 Grosvenor Road",
    "Bryanston",
    "Johannesburg",
    "Gauteng",
    "2191",
    "COJ-55019283",
    "Oakwood HOA",
    4100,
    8,
    "Visitor pin generated via MyEstate app; contact guardhouse on ext 101."
  ).lastInsertRowid);
  const jacarandaId = Number(insertProp.run(
    nalediId,
    "Jacaranda Corner",
    "Residential",
    "22 4th Avenue",
    "Parkhurst",
    "Johannesburg",
    "Gauteng",
    "2193",
    "COJ-88219044",
    "Freehold (No Body Corporate)",
    0,
    8,
    "ADT armed response linked; electric fence energiser inside garage."
  ).lastInsertRowid);
  const insertUnit = db.prepare(`
    INSERT INTO units (
      property_id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
      market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const u301 = Number(insertUnit.run(bayviewId, "Apt 301", "Apartment", 2, 2, 2, 94, 18500, 37e3, "Occupied", "Prepaid Meter", "Municipal Billed", "Ocean-facing 2-bed luxury apartment with balcony").lastInsertRowid);
  const u204 = Number(insertUnit.run(bayviewId, "Apt 204", "Apartment", 2, 1.5, 1, 82, 16800, 33600, "Occupied", "Prepaid Meter", "Municipal Billed", "Bright north-facing 2-bed apartment near promenade").lastInsertRowid);
  const u102 = Number(insertUnit.run(bayviewId, "Apt 102", "Apartment", 1, 1, 1, 58, 13900, 27800, "Vacant", "Prepaid Meter", "Municipal Billed", "Modern 1-bed lock-up-and-go steps from Sea Point Promenade").lastInsertRowid);
  const uG01 = Number(insertUnit.run(foundryId, "Loft 101", "Apartment", 2, 2, 2, 108, 22500, 45e3, "Occupied", "Prepaid Meter", "Municipal Billed", "Double-volume 2-bed residential loft with Table Mountain views").lastInsertRowid);
  const u102F = Number(insertUnit.run(foundryId, "Loft 104", "Apartment", 2, 2, 2, 96, 19500, 39e3, "Occupied", "Prepaid Meter", "Municipal Billed", "Sunny 2-bed residential loft apartment with fibre & backup inverter").lastInsertRowid);
  const u205F = Number(insertUnit.run(foundryId, "Loft 205", "Apartment", 1, 1, 1, 72, 15200, 30400, "Under Application", "Prepaid Meter", "Municipal Billed", "New York-style 1-bed residential loft apartment").lastInsertRowid);
  const uV4 = Number(insertUnit.run(oakwoodId, "Villa 4", "Townhouse", 3, 2.5, 2, 185, 24e3, 48e3, "Occupied", "Prepaid Meter", "Municipal Billed", "3-bed cluster villa with private garden & solar backup").lastInsertRowid);
  const uV9 = Number(insertUnit.run(oakwoodId, "Villa 9", "Townhouse", 3, 2.5, 2, 190, 25500, 51e3, "Under Application", "Prepaid Meter", "Municipal Billed", "Corner garden cluster near Bryanston Country Club").lastInsertRowid);
  const uMain = Number(insertUnit.run(jacarandaId, "Main House", "Freehold House", 3, 2, 2, 210, 21500, 43e3, "Occupied", "Municipal Billed", "Municipal Billed", "Renovated Parkhurst heritage home with pool & solar geyser").lastInsertRowid);
  const uCot = Number(insertUnit.run(jacarandaId, "Garden Cottage", "Apartment", 1, 1, 1, 48, 9800, 19600, "Maintenance", "Sub-Metered", "Included", "Private 1-bed garden cottage (fresh repaint in progress)").lastInsertRowid);
  const insertCoc = db.prepare(`
    INSERT INTO compliance_certificates (
      property_id, unit_id, cert_type, certificate_number, issued_by, issue_date, expiry_date, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCoc.run(bayviewId, u301, "Electrical COC", "ECOC-WC-98412", "Table Bay Electrical (Reg #ECSA-4412)", "2025-01-15", "2027-01-15", "Expiring Soon", "Renewal booked for early Jan 2027 ahead of lease extension.");
  insertCoc.run(bayviewId, u301, "Water/Plumbing COC", "WCOC-CCT-77102", "CapeFlow Plumbing Services", "2025-01-18", "2028-01-18", "Valid", "City of Cape Town transfer/rental plumbing compliance verified.");
  insertCoc.run(foundryId, uG01, "Electrical COC", "ECOC-CPT-3109", "Table Bay Electrical", "2024-11-10", "2026-11-10", "Expired", "2-year residential Electrical COC overdue \u2014 renewal inspection booked.");
  insertCoc.run(foundryId, uG01, "Gas COC", "GCOC-SAQCC-5519", "Peninsula Gas Safe", "2025-06-01", "2027-06-01", "Valid", "Residential kitchen gas hob & geyser line certified.");
  insertCoc.run(oakwoodId, uV4, "Electrical COC", "ECOC-GP-66201", "Highveld Sparks Electrical", "2025-03-10", "2027-03-10", "Valid", "Includes 5kVA Sunsynk inverter changeover compliance.");
  insertCoc.run(jacarandaId, uMain, "Electrical COC", "ECOC-GP-44108", "JHB North Electrical", "2024-12-20", "2026-12-20", "Expiring Soon", "Due this month; electric fence COC also scheduled.");
  const insertApp = db.prepare(`
    INSERT INTO applications (
      unit_id, applicant_name, applicant_email, applicant_phone, id_number, employer_name,
      net_monthly_income, credit_score, fica_complete, viewing_date, desired_move_in,
      proposed_lease_months, stage, agent_notes, landlord_recommendation
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertApp.run(
    uV9,
    "Dr. Keabetswe Mahlangu",
    "keabetswe.m@witshealth.co.za",
    "+27 82 555 8120",
    "8705140421088",
    "Wits Donald Gordon Medical Centre",
    92e3,
    742,
    1,
    "2026-11-28 14:00",
    "2027-01-01",
    12,
    "Landlord Review",
    "TPN score 742 (A-grade). 3 months bank statements & FICA verified. Affordability 27.7%.",
    "Awaiting Naledi Khumalo sign-off"
  );
  insertApp.run(
    u205F,
    "Marcus & Elena Visser",
    "marcus@vissermedia.co.za",
    "+27 76 410 2299",
    "9208035112084",
    "Visser Digital Productions",
    54e3,
    688,
    1,
    "2026-12-02 11:00",
    "2027-01-01",
    12,
    "FICA & Credit Vetting",
    "Joint application; verifying previous landlord reference in Gardens.",
    ""
  );
  insertApp.run(
    u102,
    "Chlo\xE9 Vermeulen",
    "chloe.v@ateliercape.co.za",
    "+27 84 912 3301",
    "9601190281082",
    "Atelier Cape Architects",
    46e3,
    710,
    0,
    "2026-12-06 15:30",
    "2027-01-01",
    12,
    "Viewing Scheduled",
    "Afternoon viewing confirmed; requested proof of income & certified ID copy.",
    ""
  );
  insertApp.run(
    u102,
    "Toby van Niekerk",
    "toby.vn@gmail.com",
    "+27 72 881 0045",
    "9411225091081",
    "Takealot Logistics",
    38e3,
    612,
    0,
    "",
    "2027-01-01",
    12,
    "New Inquiry",
    "Enquired via Property24 portal; affordability borderline at 36.5%, requested co-signatory.",
    ""
  );
  const insertLease = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, renewal_proposed_rent, renewal_proposed_end_date, special_conditions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const l1 = Number(insertLease.run(
    "LSE-2025-301",
    u301,
    liamId,
    hendrikId,
    "Fixed Term (CPA)",
    "2025-02-01",
    "2027-01-31",
    18500,
    8,
    1,
    37e3,
    6.25,
    4240.5,
    "PP-TR-301-BV",
    "Renewal Offered",
    19980,
    "2028-01-31",
    "No pets without Trustee written consent. 2 basement bays (#14 & #15) included."
  ).lastInsertRowid);
  const l2 = Number(insertLease.run(
    "LSE-2026-204",
    u204,
    priyaId,
    hendrikId,
    "Fixed Term (CPA)",
    "2026-04-01",
    "2027-03-31",
    16800,
    7.5,
    1,
    33600,
    6.25,
    1400,
    "PP-TR-204-BV",
    "Active",
    null,
    null,
    "Standard residential CPA lease; prepaid electricity via City of Cape Town."
  ).lastInsertRowid);
  const l3 = Number(insertLease.run(
    "LSE-2025-L101",
    uG01,
    dawidId,
    hendrikId,
    "Fixed Term (CPA)",
    "2025-06-01",
    "2027-05-31",
    22500,
    8,
    1,
    45e3,
    6.25,
    4218.75,
    "PP-TR-L101-FL",
    "Active",
    null,
    null,
    "Standard residential CPA lease; 2 undercover bays included, small cat approved by Trustees."
  ).lastInsertRowid);
  const l4 = Number(insertLease.run(
    "LSE-2026-L104",
    u102F,
    johanId,
    hendrikId,
    "Fixed Term (CPA)",
    "2026-03-01",
    "2028-02-28",
    19500,
    8,
    1,
    39e3,
    6.25,
    1828.13,
    "PP-TR-L104-FL",
    "Active",
    null,
    null,
    "Includes 2 covered residential bays and 100Mbps fibre connection."
  ).lastInsertRowid);
  const l5 = Number(insertLease.run(
    "LSE-2025-V4",
    uV4,
    thandiweId,
    nalediId,
    "Fixed Term (CPA)",
    "2025-05-01",
    "2027-04-30",
    24e3,
    8,
    1,
    48e3,
    6.25,
    4750,
    "PP-TR-V4-OW",
    "Active",
    null,
    null,
    "Garden maintenance service included via HOA; 1 small dog permitted."
  ).lastInsertRowid);
  const l6 = Number(insertLease.run(
    "LSE-2026-JC1",
    uMain,
    siphoId,
    nalediId,
    "Fixed Term (CPA)",
    "2026-01-01",
    "2026-12-31",
    21500,
    7.5,
    1,
    43e3,
    6.25,
    2463.54,
    "PP-TR-JC1-PK",
    "Expiring Soon",
    null,
    null,
    "CPA 40\u201380 business day notice window active; pool service bi-weekly by tenant."
  ).lastInsertRowid);
  const insertInv = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPay = db.prepare(`
    INSERT INTO payments (invoice_id, tenant_id, amount, payment_date, method, reference, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const periods = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
  const activeLeaseConfigs = [
    { leaseId: l1, tenantId: liamId, code: "301", rent: 18500, elec: 0, water: 420, refuse: 310 },
    { leaseId: l2, tenantId: priyaId, code: "204", rent: 16800, elec: 0, water: 360, refuse: 310 },
    { leaseId: l3, tenantId: dawidId, code: "L101", rent: 22500, elec: 0, water: 520, refuse: 340 },
    { leaseId: l4, tenantId: johanId, code: "L104", rent: 19500, elec: 0, water: 440, refuse: 320 },
    { leaseId: l5, tenantId: thandiweId, code: "V4", rent: 24e3, elec: 0, water: 640, refuse: 480 },
    { leaseId: l6, tenantId: siphoId, code: "JC1", rent: 21500, elec: 1680, water: 590, refuse: 440 }
  ];
  for (const period of periods) {
    const issueDate = `${period}-01`;
    const dueDate = `${period}-03`;
    for (const cfg of activeLeaseConfigs) {
      const total = cfg.rent + cfg.elec + cfg.water + cfg.refuse;
      const invNum = `INV-${period.replace("-", "")}-${cfg.code}`;
      let paid = total;
      let status = "Paid";
      let arrearsStage = "None";
      if (period === "2026-11" && cfg.tenantId === dawidId) {
        paid = 15e3;
        status = "Overdue";
        arrearsStage = "7-Day Demand Sent";
      } else if (period === "2026-12") {
        if (cfg.tenantId === dawidId) {
          paid = 0;
          status = "Overdue";
          arrearsStage = "Friendly Reminder Sent";
        } else if (cfg.tenantId === siphoId) {
          paid = 0;
          status = "Unpaid";
          arrearsStage = "None";
        }
      }
      const invId = Number(insertInv.run(
        invNum,
        cfg.leaseId,
        cfg.tenantId,
        period,
        issueDate,
        dueDate,
        cfg.rent,
        cfg.elec,
        cfg.water,
        cfg.refuse,
        0,
        "",
        total,
        paid,
        status,
        arrearsStage
      ).lastInsertRowid);
      if (paid > 0) {
        insertPay.run(
          invId,
          cfg.tenantId,
          paid,
          `${period}-02`,
          "EFT",
          `EFT-${period.replace("-", "")}-${cfg.code}`,
          "Agent"
        );
      }
    }
  }
  const insertStmt = db.prepare(`
    INSERT INTO landlord_statements (
      statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
      vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status,
      payout_date, payout_reference, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const period of periods) {
    const pShort = period.replace("-", "");
    const hendrikGross = period === "2026-11" ? 18500 + 730 + (16800 + 670) + 15e3 + (19500 + 760) : period === "2026-12" ? 18500 + 730 + (16800 + 670) + (19500 + 760) : 18500 + 730 + (16800 + 670) + (22500 + 860) + (19500 + 760);
    const hFee = Math.round(hendrikGross * 0.085 * 100) / 100;
    const hVat = Math.round(hFee * 0.15 * 100) / 100;
    const hMaint = period === "2026-10" ? 1850 : 0;
    const hLevy = 7250;
    const hNet = Math.round((hendrikGross - hFee - hVat - hMaint - hLevy) * 100) / 100;
    const isDec = period === "2026-12";
    insertStmt.run(
      `STMT-HB-${pShort}`,
      hendrikId,
      period,
      hendrikGross,
      hFee,
      hVat,
      hMaint,
      hLevy,
      hNet,
      isDec ? "Pending Payout" : "Paid Out",
      isDec ? "" : `${period}-06`,
      isDec ? "" : `FNB-EFT-HB-${pShort}`,
      isDec ? "Awaiting Loft 101 December rent clearance before final sweep." : "Monthly rental remittance settled to Botha Property Trust."
    );
    const nalediGross = period === "2026-12" ? 24e3 + 1120 : 24e3 + 1120 + (21500 + 2710);
    const nFee = Math.round(nalediGross * 0.08 * 100) / 100;
    const nVat = Math.round(nFee * 0.15 * 100) / 100;
    const nMaint = period === "2026-11" ? 1450 : 0;
    const nLevy = 4100;
    const nNet = Math.round((nalediGross - nFee - nVat - nMaint - nLevy) * 100) / 100;
    insertStmt.run(
      `STMT-NK-${pShort}`,
      nalediId,
      period,
      nalediGross,
      nFee,
      nVat,
      nMaint,
      nLevy,
      nNet,
      isDec ? "Pending Payout" : "Paid Out",
      isDec ? "" : `${period}-06`,
      isDec ? "" : `SBSA-EFT-NK-${pShort}`,
      isDec ? "Jacaranda Corner December invoice pending tenant EFT." : "Monthly rental remittance settled to Khumalo Urban Investments."
    );
  }
  const insertContractor = db.prepare(`
    INSERT INTO contractors (company_name, contact_person, trade, phone, email, callout_fee, rating, verified_insured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const cPlumb = Number(insertContractor.run("CapeFlow Plumbing & Geysers", "Gavin Jacobs", "Plumbing & Geysers", "+27 82 334 9001", "dispatch@capeflow.co.za", 650, 4.9, 1).lastInsertRowid);
  const cElec = Number(insertContractor.run("Highveld Sparks Electrical", "Ruan Pretorius", "Electrical & Solar", "+27 83 771 2040", "jobs@highveldsparks.co.za", 700, 4.8, 1).lastInsertRowid);
  const cBuild = Number(insertContractor.run("UrbanCraft Waterproofing & Paint", "Sizwe Dlamini", "Waterproofing & General", "+27 72 609 4412", "quotes@urbancraft.co.za", 500, 4.7, 1).lastInsertRowid);
  const cHvac = Number(insertContractor.run("Atlantic Air & Appliances", "Marco Rossi", "Aircon & Appliances", "+27 82 889 1122", "service@atlanticair.co.za", 850, 4.9, 1).lastInsertRowid);
  const cLock = Number(insertContractor.run("MetroSafe Locksmiths & Access", "Kevin Naicker", "Security & Locks", "+27 79 441 8870", "help@metrosafe.co.za", 550, 4.6, 1).lastInsertRowid);
  const insertTicket = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, contractor_id, title, description, category, priority,
      status, quoted_amount, quote_description, landlord_approval_status, landlord_notes,
      final_cost, cost_responsibility, scheduled_date, access_instructions, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTicket.run(
    "MNT-2026-104",
    uV4,
    thandiweId,
    cElec,
    "Inverter MPPT Board & Surge Arrestor Replacement",
    "Solar inverter displays F18 overload fault during load-shedding switchover; backup batteries not charging.",
    "Electrical & Solar",
    "High",
    "Pending Landlord Approval",
    6850,
    "Supply & fit Sunsynk MPPT control board, Type 2 DC surge protection & COC re-test.",
    "Pending",
    "",
    null,
    "Landlord",
    "2026-12-08 09:00",
    "Tenant available mornings before 10:30 or housekeeper Grace can grant access.",
    "2026-12-01 08:45:00",
    ""
  );
  insertTicket.run(
    "MNT-2026-103",
    u301,
    liamId,
    cPlumb,
    "Bathroom Mixer Leak & Pressure Valve Drip",
    "Noticeable drip under main en-suite vanity mixer and geyser overflow relief valve.",
    "Plumbing & Geysers",
    "Medium",
    "In Progress",
    1650,
    "Replace 400kPa pressure control valve & Grohe cartridge seal.",
    "Not Required",
    "Within R 2,500 agent auto-approve mandate.",
    null,
    "Landlord",
    "2026-12-05 10:30",
    "Call Liam 30 mins prior; spare key with building caretaker Petrus.",
    "2026-11-29 14:20:00",
    ""
  );
  insertTicket.run(
    "MNT-2026-105",
    uG01,
    dawidId,
    null,
    "Basement Garage Door Motor & Remote Sensor Fault",
    "Automated residential garage door stops halfway when closing; manual release needed.",
    "Security & Locks",
    "High",
    "Reported",
    null,
    "",
    "Not Required",
    "",
    null,
    "Landlord",
    "",
    "Tenant works from home Tue/Thu or leave keys with building concierge.",
    "2026-12-03 16:10:00",
    ""
  );
  insertTicket.run(
    "MNT-2026-098",
    u204,
    priyaId,
    cLock,
    "Sliding Balcony Door Latch & Cylinder Replacement",
    "Balcony sliding door latch jammed; replaced cylinder and aligned rollers.",
    "Security & Locks",
    "Medium",
    "Completed",
    1850,
    "Full cylinder kit + track alignment.",
    "Not Required",
    "Auto-approved under mandate.",
    1850,
    "Landlord",
    "2026-10-14 09:00",
    "Key with concierge.",
    "2026-10-11 11:00:00",
    "2026-10-14 13:30:00"
  );
  insertTicket.run(
    "MNT-2026-101",
    uCot,
    null,
    cBuild,
    "Garden Cottage Interior Repaint & Damp Seal",
    "Pre-letting refresh: anti-fungal damp seal on south wall and two coats washable matte.",
    "Waterproofing & General",
    "Low",
    "In Progress",
    4200,
    "Full interior repaint + damp membrane.",
    "Approved",
    "Approved by Naledi via portal.",
    null,
    "Landlord",
    "2026-12-04 08:00",
    "Keys in Agent lockbox.",
    "2026-11-24 09:30:00",
    ""
  );
  void cHvac;
  const insertInsp = db.prepare(`
    INSERT INTO inspections (
      unit_id, lease_id, inspection_type, scheduled_date, completed_date, status,
      overall_summary, agent_signed, tenant_signed, tenant_overall_comment, estimated_deposit_deduction
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertInspItem = db.prepare(`
    INSERT INTO inspection_items (
      inspection_id, room_area, condition, agent_notes, tenant_notes, estimated_repair_cost, responsibility
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insp1 = Number(insertInsp.run(
    uV4,
    l5,
    "Interim",
    "2026-12-02",
    "2026-12-02",
    "Awaiting Tenant Sign-Off",
    "Property very well kept. Minor scuffing in passage noted as fair wear & tear; solar inverter fault logged separately.",
    1,
    0,
    "",
    0
  ).lastInsertRowid);
  const rooms1 = [
    ["Entrance & Security", "Excellent", "Intercom, motorised gate & alarm sensors all responsive.", "", 0, "None"],
    ["Lounge & Dining Area", "Good", "Tiled floors intact; light scuff mark on north passage wall (fair wear & tear).", "", 0, "None"],
    ["Kitchen & Scullery", "Excellent", "Smeg gas hob, oven & Caesarstone tops spotless; extractor clean.", "", 0, "None"],
    ["Main Bedroom & BICs", "Good", "Built-in cupboards & blinds operating smoothly.", "", 0, "None"],
    ["Bathrooms & Geyser", "Good", "No damp or grout cracks; solar geyser drip tray dry.", "", 0, "None"],
    ["Patio, Garden & Garage", "Fair (Wear & Tear)", "Inverter showing F18 fault (ticket MNT-2026-104 logged for Landlord approval).", "", 0, "Landlord"]
  ];
  for (const r of rooms1) insertInspItem.run(insp1, ...r);
  const insp2 = Number(insertInsp.run(
    u301,
    l1,
    "Ingoing",
    "2025-02-01",
    "2025-02-01",
    "Completed & Signed",
    "Handed over freshly painted in pristine condition with 2 sets of keys and 2 access tags.",
    1,
    1,
    "Agreed with all notes. Small hairline paint mark behind lounge door noted.",
    0
  ).lastInsertRowid);
  const rooms2 = [
    ["Entrance & Security", "Excellent", "Smart lock & intercom tested; 2 tags handed over.", "Confirmed 2 tags received.", 0, "None"],
    ["Lounge & Dining Area", "Excellent", "Oak vinyl flooring spotless; sea-facing sliders smooth.", "Minor mark behind door.", 0, "None"],
    ["Kitchen & Scullery", "Excellent", "Bosch oven & induction hob new.", "Verified working.", 0, "None"],
    ["Main Bedroom & BICs", "Excellent", "Carpets steam-cleaned prior to occupation.", "Clean.", 0, "None"],
    ["Bathrooms & Geyser", "Excellent", "Frameless glass shower sealed.", "All good.", 0, "None"],
    ["Balcony & Basement Bays", "Excellent", "Bays #14 and #15 clear.", "Verified.", 0, "None"]
  ];
  for (const r of rooms2) insertInspItem.run(insp2, ...r);
  const insp3 = Number(insertInsp.run(
    uMain,
    l6,
    "Interim",
    "2026-12-12",
    "",
    "Scheduled",
    "Scheduled pre-expiry condition inspection ahead of 2026-12-31 lease milestone.",
    0,
    0,
    "",
    0
  ).lastInsertRowid);
  const rooms3 = [
    ["Entrance & Security", "Good", "Pending inspection.", "", 0, "None"],
    ["Lounge & Dining Area", "Good", "Pending inspection.", "", 0, "None"],
    ["Kitchen & Stove", "Good", "Pending inspection.", "", 0, "None"],
    ["Main Bedroom & BICs", "Good", "Pending inspection.", "", 0, "None"],
    ["Bathrooms & Geyser", "Good", "Pending inspection.", "", 0, "None"],
    ["Garden, Pool & Exterior", "Good", "Pending inspection.", "", 0, "None"]
  ];
  for (const r of rooms3) insertInspItem.run(insp3, ...r);
  const insertMsg = db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run(
    "Loft 101 December Arrears & Bayview Renewal",
    hendrikId,
    agentId,
    foundryId,
    "Hi Hendrik, quick update: we sent Liam O\u2019Connor the 8% renewal offer for Apt 301 (R 19,980/mo). Also, Dawid & Annette Smit (Loft 101) still have R 8,360 outstanding from November \u2014 we issued a 7-Day Demand Notice.",
    1,
    1,
    "2026-12-02 09:15:00"
  );
  insertMsg.run(
    "Loft 101 December Arrears & Bayview Renewal",
    hendrikId,
    hendrikId,
    foundryId,
    "Thanks Annelize. Please keep me posted if Dawid submits a payment plan by Friday, and thanks for getting the Bayview renewal offer out early.",
    0,
    1,
    "2026-12-02 11:40:00"
  );
  insertMsg.run(
    "Oakwood Villa 4 Inverter Quote & Villa 9 Applicant",
    nalediId,
    agentId,
    oakwoodId,
    "Hi Naledi, we uploaded the R 6,850 Sunsynk MPPT repair quote for Villa 4 for your approval, as well as Dr. Keabetswe Mahlangu\u2019s vetted application for Villa 9 (TPN 742).",
    1,
    0,
    "2026-12-03 10:05:00"
  );
  insertMsg.run(
    "Apt 301 Lease Renewal Offer (2027\u20132028)",
    liamId,
    agentId,
    bayviewId,
    "Hi Liam, your fixed-term lease expires on 31 Jan 2027. We have loaded your 12-month renewal offer at R 19,980/month (8% escalation) in your Tenant Portal for easy review and acceptance.",
    1,
    0,
    "2026-12-02 15:00:00"
  );
  insertMsg.run(
    "Villa 4 Interim Inspection & Inverter Repair",
    thandiweId,
    agentId,
    oakwoodId,
    "Hi Thandiwe, thank you for welcoming us yesterday! Your interim inspection report is ready for your co-signature under Lease & Inspections, and Highveld Sparks\u2019 inverter quote is with the owner.",
    1,
    0,
    "2026-12-03 08:30:00"
  );
  const insertAnn = db.prepare(`
    INSERT INTO announcements (title, body, audience, property_id, priority, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertAnn.run(
    "Bayview Terraces: Annual Water Tank & Pump Servicing",
    "City water booster pumps will undergo scheduled maintenance on Tuesday 9 Dec 2026 between 09:30 and 12:30. Please store drinking water beforehand.",
    "Tenants",
    bayviewId,
    "Important",
    "2026-12-02 08:00:00"
  );
  insertAnn.run(
    "December Trust Cutoff & Festive Office Hours",
    "All rental EFT payments reflecting before 15:00 on 22 December will be included in the pre-holiday landlord sweep. Emergency 24/7 maintenance remains active on +27 82 555 0101.",
    "All",
    null,
    "Normal",
    "2026-12-01 09:00:00"
  );
  insertAnn.run(
    "Oakwood Estate: Festive Gate Security & Visitor PINs",
    "From 12 Dec to 5 Jan, contractors require 24-hour prior registration with the HOA guardhouse and valid ID on arrival.",
    "Tenants",
    oakwoodId,
    "Normal",
    "2026-12-03 12:00:00"
  );
  const insertDoc = db.prepare(`
    INSERT INTO documents (
      title, category, property_id, lease_id, owner_user_id, visibility, file_name, file_size, summary_content, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDoc.run(
    "Signed Lease Agreement \u2014 Apt 301 Bayview Terraces",
    "Lease Agreement",
    bayviewId,
    l1,
    liamId,
    "both",
    "LSE-2025-301_Liam_OConnor_Signed.pdf",
    "1.4 MB",
    "RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nProperty: Apt 301, Bayview Terraces, 48 Beach Road, Sea Point\nLandlord: Botha Property Trust (rep. by PropPulse Property Management)\nTenant: Liam O\u2019Connor (ID 9104155182083)\nTerm: 2025-02-01 to 2027-01-31\nMonthly Rental: R 18,500.00 | Escalation: 8.0% p.a.\nSecurity Deposit in Trust: R 37,000.00 (FNB Trust Ref PP-TR-301-BV) accruing interest per Rental Housing Act 50 of 1999.",
    "2025-01-25 14:00:00"
  );
  insertDoc.run(
    "Signed Lease Agreement \u2014 Villa 4 Oakwood Estate",
    "Lease Agreement",
    oakwoodId,
    l5,
    thandiweId,
    "both",
    "LSE-2025-V4_Thandiwe_Mokoena.pdf",
    "1.6 MB",
    "RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nProperty: Villa 4, Oakwood Estate, 14 Grosvenor Road, Bryanston\nLandlord: Khumalo Urban Investments (Pty) Ltd\nTenant: Thandiwe Mokoena (ID 8809220481087)\nTerm: 2025-05-01 to 2027-04-30\nMonthly Rental: R 24,000.00 | Deposit Held: R 48,000.00.",
    "2025-04-22 10:30:00"
  );
  insertDoc.run(
    "Signed Lease Agreement \u2014 Loft 101 Foundry Residential Lofts",
    "Lease Agreement",
    foundryId,
    l3,
    dawidId,
    "both",
    "LSE-2025-L101_Dawid_Smit.pdf",
    "1.5 MB",
    "RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nPremises: Loft 101, Foundry Residential Lofts, 118 Albert Road, Woodstock\nTenant: Dawid & Annette Smit (ID 8605145182084)\nTerm: 24 Months (2025-06-01 to 2027-05-31) | Escalation: 8.0%\nRental: R 22,500.00/mo | Deposit Held in Trust: R 45,000.00.",
    "2025-05-20 16:00:00"
  );
  insertDoc.run(
    "Bayview Terraces Conduct & House Rules",
    "Body Corporate Rules",
    bayviewId,
    null,
    null,
    "both",
    "Bayview_Body_Corporate_Conduct_Rules_2026.pdf",
    "840 KB",
    "BAYVIEW BODY CORPORATE CONDUCT RULES\n1. Quiet hours: 22:00 to 07:00 daily.\n2. Short-term Airbnb/holiday letting strictly prohibited (<30 days).\n3. Refuse & recycling rooms located on Basement Level 1.\n4. Move-in/out bookings require 48-hour caretaker notice.",
    "2026-01-10 09:00:00"
  );
  insertDoc.run(
    "Managing Agent Mandate \u2014 Botha Property Trust",
    "Agency Mandate",
    bayviewId,
    null,
    hendrikId,
    "landlord",
    "PropPulse_Mandate_BothaTrust_2026.pdf",
    "620 KB",
    "EXCLUSIVE LETTING & FULL MANAGEMENT MANDATE\nClient: Botha Property Trust\nCommission: 8.5% excl. VAT on gross collected rental\nMaintenance Auto-Approve Threshold: R 2,500.00 per incident\nTrust Account: FNB PPRA Section 54 Trust Account.",
    "2025-01-05 11:00:00"
  );
  insertDoc.run(
    "Managing Agent Mandate \u2014 Khumalo Urban Investments",
    "Agency Mandate",
    oakwoodId,
    null,
    nalediId,
    "landlord",
    "PropPulse_Mandate_KhumaloUrban_2026.pdf",
    "590 KB",
    "EXCLUSIVE LETTING & FULL MANAGEMENT MANDATE\nClient: Khumalo Urban Investments (Pty) Ltd\nCommission: 8.0% excl. VAT on gross collected rental\nMaintenance Auto-Approve Threshold: R 3,000.00 per incident.",
    "2025-04-02 10:00:00"
  );
  insertDoc.run(
    "FICA & TPN Vetting Pack \u2014 Dr. Keabetswe Mahlangu",
    "Application Vetting",
    oakwoodId,
    null,
    nalediId,
    "landlord",
    "TPN_FICA_Pack_Mahlangu_Villa9.pdf",
    "910 KB",
    "APPLICANT SCREENING SUMMARY\nApplicant: Dr. Keabetswe Mahlangu\nTPN Credit Score: 742 (Low Risk / A-Grade)\nVerified Net Income: R 92,000/mo | Rent-to-Income: 27.7%\nFICA ID, Proof of Address & 3 Months Bank Statements verified.",
    "2026-11-30 13:15:00"
  );
  insertDoc.run(
    "PPRA Agency Fidelity Fund Certificate 2026",
    "Compliance & Trust",
    null,
    null,
    agentId,
    "both",
    "PPRA_FFC_PropPulse_2026.pdf",
    "410 KB",
    "PROPERTY PRACTITIONERS REGULATORY AUTHORITY\nEntity: PropPulse Property Management (Pty) Ltd\nFFC Number: FFC-2026-88412 | Valid through 31 Dec 2026\nTrust Account Audited by Mazars SA.",
    "2026-01-02 08:00:00"
  );
  seedLeadsAndViewings(db);
  seedAgencyPortal(db);
  seedAdditionalResidentialHouses(db);
  seedResidentialHouseLandlords(db);
  seedMarketingData(db);
  seedAgentWorkLogs(db);
  seedFormsDatabases(db);
  balanceAgentPropertyAssignments(db);
  seedVerifiedDemoLandlord(db);
  seedVerifiedDemoTenant(db);
  seedSeeffHermanusAgency(db);
}
function seedAgencyPortal(db) {
  const settingsRow = db.prepare("SELECT COUNT(*) AS c FROM agency_settings").get();
  if (settingsRow.c === 0) {
    db.prepare(`
      INSERT INTO agency_settings (
        id, agency_name, trading_as, ppra_ffc_number, ppra_ffc_expiry, vat_number,
        trust_bank_name, trust_account_number, default_commission_pct, default_escalation_pct,
        default_auto_approve_limit, headquarters, principal_email
      ) VALUES (
        1, 'PropPulse Property Management (Pty) Ltd', 'PropPulse SA', 'FFC-2026-88412', '2026-12-31',
        '4091827364', 'First National Bank (FNB)', '6289-4410-7741 (Sec 54 Trust)', 8.5, 8.0, 2500.0,
        'Cape Town & Johannesburg', 'pieter@proppulse.co.za'
      )
    `).run();
  }
  const agencyUser = db.prepare("SELECT id FROM users WHERE role = 'agency' LIMIT 1").get();
  if (!agencyUser) {
    db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, tax_reference, bank_name, bank_account_masked, branch, agent_split_pct, monthly_target, ffc_expiry_date
      ) VALUES (
        'agency', 'Pieter van Wyk', 'pieter@proppulse.co.za', 'demo123', '+27 82 555 0100',
        'FFC-PRIN-2026-001', 'Verified', 'PW',
        'PropPulse Property Management (Pty) Ltd', '9045123456', 'FNB Trust Account', '**** 7741',
        'National HQ', 100, 0, '2027-12-31'
      )
    `).run();
  }
  const existingThabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get();
  let thaboId = existingThabo?.id;
  if (!thaboId) {
    thaboId = Number(db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date
      ) VALUES (
        'agent', 'Thabo Mthembu', 'thabo@proppulse.co.za', 'demo123', '+27 83 555 0202',
        'FFC-2026-90211', 'Verified', 'TM',
        'PropPulse Johannesburg Branch', 'Johannesburg', 55, 8000, '2027-06-30'
      )
    `).run().lastInsertRowid);
  }
  const existingMarelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get();
  if (!existingMarelize) {
    db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date
      ) VALUES (
        'agent', 'Marelize Joubert', 'marelize@proppulse.co.za', 'demo123', '+27 72 555 0303',
        'FFC-2026-77319', 'Verified', 'MJ',
        'PropPulse Atlantic Seaboard', 'Cape Town', 60, 6500, '2026-12-20'
      )
    `).run();
  }
  db.prepare(`
    UPDATE users
    SET branch = 'Cape Town', agent_split_pct = 65, monthly_target = 10000, ffc_expiry_date = '2027-08-31'
    WHERE LOWER(email) = 'annelize@proppulse.co.za'
  `).run();
  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get();
  if (annelize) {
    db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL AND province = 'Western Cape'").run(annelize.id);
  }
  if (thaboId) {
    db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL AND province = 'Gauteng'").run(thaboId);
  }
  if (annelize) {
    db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL").run(annelize.id);
  }
}
function seedAdditionalResidentialHouses(db) {
  const exists = db.prepare("SELECT id FROM properties WHERE name = 'Constantia Oaks Homestead' LIMIT 1").get();
  if (exists) return;
  const hendrik = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'hendrik@bothatrust.co.za'").get();
  const naledi = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'naledi@khumaloinvest.co.za'").get();
  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get();
  const thabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get();
  const marelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get();
  if (!hendrik || !naledi) return;
  const insertProp = db.prepare(`
    INSERT INTO properties (
      landlord_id, assigned_agent_id, name, category, street_address, suburb, city, province, postal_code,
      municipal_account_ref, body_corporate_name, monthly_levy_estimate, commission_pct, access_notes
    ) VALUES (?, ?, ?, 'Residential', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertUnit = db.prepare(`
    INSERT INTO units (
      property_id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
      market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    ) VALUES (?, ?, 'Freehold House', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertCoc = db.prepare(`
    INSERT INTO compliance_certificates (
      property_id, unit_id, cert_type, certificate_number, issued_by, issue_date, expiry_date, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTenant = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      employer_or_business, monthly_net_income, emergency_contact_name, emergency_contact_phone
    ) VALUES ('tenant', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?, ?, ?)
  `);
  const insertLease = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, special_conditions
    ) VALUES (?, ?, ?, ?, 'Fixed Term (CPA)', ?, ?, ?, 8.0, 1, ?, 6.25, ?, ?, 'Active', ?)
  `);
  const insertInv = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, '2026-12', '2026-12-01', '2026-12-03', ?, ?, ?, ?, 0, '', ?, ?, 'Paid', 'None')
  `);
  const pConst = Number(insertProp.run(
    hendrik.id,
    marelize?.id || annelize?.id || null,
    "Constantia Oaks Homestead",
    "18 Pagasvlei Road",
    "Constantia",
    "Cape Town",
    "Western Cape",
    "7806",
    "CCT-77821904",
    "Freehold (No Body Corporate)",
    0,
    8.5,
    "Automated driveway gate; alarm code & borehole pump manual in kitchen pantry."
  ).lastInsertRowid);
  const uConst = Number(insertUnit.run(
    pConst,
    "Main Residence",
    4,
    3.5,
    3,
    360,
    42e3,
    84e3,
    "Vacant",
    "Prepaid + 8kVA Solar",
    "Borehole & Municipal",
    "4-bed Constantia family home with heated pool, borehole, solar inverter & lush garden"
  ).lastInsertRowid);
  insertCoc.run(pConst, uConst, "Electrical COC", "ECOC-WC-88401", "Southern Suburbs Electrical", "2025-09-12", "2027-09-12", "Valid", "Includes 8kVA Sunsynk solar installation.");
  insertCoc.run(pConst, uConst, "Water/Plumbing COC", "WCOC-CCT-55901", "CapeFlow Plumbing Services", "2025-09-15", "2028-09-15", "Valid", "City of Cape Town bylaw compliant.");
  const pClar = Number(insertProp.run(
    hendrik.id,
    annelize?.id || null,
    "Claremont Heritage House",
    "9 Cavendish Close",
    "Claremont",
    "Cape Town",
    "Western Cape",
    "7708",
    "CCT-66412098",
    "Freehold (No Body Corporate)",
    0,
    8.5,
    "Street-facing pedestrian gate with intercom; double garage remote handed to tenant."
  ).lastInsertRowid);
  const uClar = Number(insertUnit.run(
    pClar,
    "Main House",
    3,
    2,
    2,
    225,
    28500,
    57e3,
    "Occupied",
    "Prepaid Meter",
    "Municipal Billed",
    "Renovated 3-bed Claremont family home walking distance to top schools & Cavendish"
  ).lastInsertRowid);
  insertCoc.run(pClar, uClar, "Electrical COC", "ECOC-WC-71022", "Table Bay Electrical", "2025-05-01", "2027-05-01", "Valid", "Full DB upgrade certified.");
  const tBarnard = Number(insertTenant.run(
    "Claire & Pieter Barnard",
    "claire.barnard@capemed.co.za",
    "+27 82 614 8820",
    "8904120412082",
    "CB",
    "Claremont Surgical Associates",
    112e3,
    "Hendrik Barnard",
    "+27 82 614 8821"
  ).lastInsertRowid);
  const lClar = Number(insertLease.run(
    "LSE-2026-CL1",
    uClar,
    tBarnard,
    hendrik.id,
    "2026-02-01",
    "2027-01-31",
    28500,
    57e3,
    2968.75,
    "PP-TR-CL1-CH",
    "2 family pets permitted; garden maintained by tenant."
  ).lastInsertRowid);
  insertInv.run("INV-202612-CL1", lClar, tBarnard, 28500, 0, 680, 420, 29600, 29600);
  const pWat = Number(insertProp.run(
    naledi.id,
    thabo?.id || annelize?.id || null,
    "Waterkloof Ridge Family Home",
    "42 Aries Street",
    "Waterkloof Ridge",
    "Pretoria",
    "Gauteng",
    "0181",
    "COT-99301442",
    "Freehold (Boomed Suburb)",
    950,
    8,
    "Boomed street security; keys stored at Johannesburg branch office."
  ).lastInsertRowid);
  const uWat = Number(insertUnit.run(
    pWat,
    "Main Residence",
    4,
    3,
    2,
    310,
    31e3,
    62e3,
    "Vacant",
    "Prepaid + Solar Backup",
    "Municipal Billed",
    "4-bed entertainer home in boomed Waterkloof Ridge with lapa, pool & solar backup"
  ).lastInsertRowid);
  insertCoc.run(pWat, uWat, "Electrical COC", "ECOC-GP-80211", "Tshwane Sparks Electrical", "2025-10-01", "2027-10-01", "Valid", "Solar & electric fence certified.");
  insertCoc.run(pWat, uWat, "Gas COC", "GCOC-GP-44102", "Highveld Gas Safe", "2025-10-02", "2027-10-02", "Valid", "Kitchen gas hob & braai manifold certified.");
  const pDain = Number(insertProp.run(
    naledi.id,
    thabo?.id || annelize?.id || null,
    "Dainfern Valley Residence",
    "114 Riverbend Lane",
    "Dainfern",
    "Johannesburg",
    "Gauteng",
    "2055",
    "COJ-44109822",
    "Dainfern Valley Estate HOA",
    3850,
    8,
    "Biometric estate access; contractor clearance via HOA portal."
  ).lastInsertRowid);
  const uDain = Number(insertUnit.run(
    pDain,
    "Main House",
    4,
    3.5,
    2,
    340,
    36500,
    73e3,
    "Occupied",
    "Prepaid Meter",
    "Municipal Billed",
    "4-bed riverside estate house with covered patio, pool & staff accommodation"
  ).lastInsertRowid);
  insertCoc.run(pDain, uDain, "Electrical COC", "ECOC-GP-51904", "Highveld Sparks Electrical", "2025-01-20", "2027-01-20", "Expiring Soon", "Renewal scheduled with estate electrician.");
  const tMolefe = Number(insertTenant.run(
    "Mpho & Lindiwe Molefe",
    "mpho.molefe@sandtonlaw.co.za",
    "+27 83 701 5544",
    "8509195281089",
    "MM",
    "Molefe & Partners Attorneys",
    138e3,
    "Kgomotso Molefe",
    "+27 83 701 5545"
  ).lastInsertRowid);
  const lDain = Number(insertLease.run(
    "LSE-2026-DV1",
    uDain,
    tMolefe,
    naledi.id,
    "2026-03-01",
    "2028-02-28",
    36500,
    73e3,
    3421.88,
    "PP-TR-DV1-DF",
    "24-month corporate-backed residential lease; estate rules apply."
  ).lastInsertRowid);
  insertInv.run("INV-202612-DV1", lDain, tMolefe, 36500, 0, 890, 510, 37900, 37900);
  const pUmh = Number(insertProp.run(
    hendrik.id,
    marelize?.id || annelize?.id || null,
    "Umhlanga Ridge Coastal House",
    "7 Marine View Drive",
    "Umhlanga Rocks",
    "Durban",
    "KwaZulu-Natal",
    "4320",
    "ETH-31098455",
    "Freehold (No Body Corporate)",
    0,
    8.5,
    "Blue Security armed response; lockbox mounted beside garage side door."
  ).lastInsertRowid);
  const uUmh = Number(insertUnit.run(
    pUmh,
    "Main House",
    3,
    2.5,
    2,
    255,
    29500,
    59e3,
    "Under Application",
    "Prepaid Meter",
    "Municipal Billed",
    "Sea-view 3-bed coastal house with timber entertainment deck, splash pool & ducted aircon"
  ).lastInsertRowid);
  insertCoc.run(pUmh, uUmh, "Electrical COC", "ECOC-KZN-60114", "North Coast Electrical", "2025-11-05", "2027-11-05", "Valid", "Ducted HVAC & surge protection certified.");
}
function seedResidentialHouseLandlords(db) {
  const existing = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'gerhard@krugertrust.co.za'").get();
  if (existing) return;
  const insertLandlord = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
      emergency_contact_name, emergency_contact_phone
    ) VALUES ('landlord', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const krugerId = Number(insertLandlord.run(
    "Dr. Gerhard Kruger",
    "gerhard@krugertrust.co.za",
    "+27 82 451 9021",
    "IT 3188/2016",
    "GK",
    "Kruger Family Trust",
    "9051284710",
    "Investec Private Bank",
    "**** 6102",
    8.5,
    3500,
    "Elsa Kruger",
    "+27 82 451 9022"
  ).lastInsertRowid);
  const sitholeId = Number(insertLandlord.run(
    "Bongani Sithole",
    "bongani@sitholeprop.co.za",
    "+27 83 609 3318",
    "7908145312084",
    "BS",
    "Sithole Residential Holdings",
    "9244109823",
    "Absa Private Bank",
    "**** 2847",
    8,
    3e3,
    "Nomsa Sithole",
    "+27 83 609 3319"
  ).lastInsertRowid);
  const ismailId = Number(insertLandlord.run(
    "Farhana Ismail",
    "farhana@ismailestates.co.za",
    "+27 82 884 7120",
    "2018/512098/07",
    "FI",
    "Ismail Estate Investments (Pty) Ltd",
    "9388412009",
    "Nedbank Private Wealth",
    "**** 7390",
    8,
    4e3,
    "Yusuf Ismail",
    "+27 82 884 7121"
  ).lastInsertRowid);
  const pretoriusId = Number(insertLandlord.run(
    "Riaan Pretorius",
    "riaan@pretoriuscoastal.co.za",
    "+27 84 712 4401",
    "IT 1904/2020",
    "RP",
    "Pretorius Coastal Trust",
    "9110928374",
    "First National Bank",
    "**** 5088",
    8.5,
    2500,
    "Michelle Pretorius",
    "+27 84 712 4402"
  ).lastInsertRowid);
  const assignProp = db.prepare("UPDATE properties SET landlord_id = ? WHERE name = ?");
  const assignLease = db.prepare(`
    UPDATE leases SET landlord_id = ?
    WHERE unit_id IN (SELECT u.id FROM units u JOIN properties p ON p.id = u.property_id WHERE p.name = ?)
  `);
  assignProp.run(krugerId, "Constantia Oaks Homestead");
  assignProp.run(krugerId, "Claremont Heritage House");
  assignLease.run(krugerId, "Claremont Heritage House");
  assignProp.run(sitholeId, "Waterkloof Ridge Family Home");
  assignProp.run(ismailId, "Dainfern Valley Residence");
  assignLease.run(ismailId, "Dainfern Valley Residence");
  assignProp.run(pretoriusId, "Umhlanga Ridge Coastal House");
  const insertStmt = db.prepare(`
    INSERT INTO landlord_statements (
      statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
      vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status,
      payout_date, payout_reference, notes
    ) VALUES (?, ?, '2026-12', ?, ?, ?, 0, ?, ?, 'Paid Out', '2026-12-05', ?, ?)
  `);
  const kGross = 29600;
  const kFee = Math.round(kGross * 0.085 * 100) / 100;
  const kVat = Math.round(kFee * 0.15 * 100) / 100;
  const kNet = Math.round((kGross - kFee - kVat) * 100) / 100;
  insertStmt.run("STMT-GK-202612", krugerId, kGross, kFee, kVat, 0, kNet, "INV-EFT-GK-202612", "Claremont Heritage House Dec rental settled; Constantia Oaks currently marketed.");
  const iGross = 37900;
  const iFee = Math.round(iGross * 0.08 * 100) / 100;
  const iVat = Math.round(iFee * 0.15 * 100) / 100;
  const iLevy = 3850;
  const iNet = Math.round((iGross - iFee - iVat - iLevy) * 100) / 100;
  insertStmt.run("STMT-FI-202612", ismailId, iGross, iFee, iVat, iLevy, iNet, "NED-EFT-FI-202612", "Dainfern Valley Residence Dec rental settled net of HOA levy.");
}
function seedMarketingData(db) {
  const accCount = db.prepare("SELECT COUNT(*) AS c FROM social_accounts").get();
  if (accCount.c === 0) {
    const insertAcc = db.prepare(`
      INSERT INTO social_accounts (platform, handle, page_name, profile_url, followers_count, status, connected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAcc.run("Instagram", "@proppulse.sa", "PropPulse Rentals SA", "https://instagram.com/proppulse.sa", 4820, "Connected", "2026-10-12");
    insertAcc.run("Facebook", "PropPulseRentalsSA", "PropPulse Property Management", "https://facebook.com/PropPulseRentalsSA", 6340, "Connected", "2026-10-12");
    insertAcc.run("LinkedIn", "proppulse-sa", "PropPulse Residential Lettings", "https://linkedin.com/company/proppulse-sa", 2190, "Connected", "2026-11-01");
    insertAcc.run("WhatsApp Business", "+27 82 555 0101", "PropPulse Lettings Desk", "https://wa.me/27825550101", 1450, "Connected", "2026-10-15");
    insertAcc.run("TikTok", "@proppulse_tours", "PropPulse Property Tours", "https://tiktok.com/@proppulse_tours", 3120, "Disconnected", "");
    insertAcc.run("Property24", "agency-proppulse-88412", "PropPulse SA Syndication Feed", "https://property24.com", 0, "Connected", "2026-09-01");
  }
  const postCount = db.prepare("SELECT COUNT(*) AS c FROM marketing_posts").get();
  if (postCount.c > 0) return;
  const findUnit = db.prepare("SELECT id, property_id FROM units WHERE unit_number = ? LIMIT 1");
  const u102 = findUnit.get("Apt 102");
  const u205 = findUnit.get("Loft 205");
  const uV9 = findUnit.get("Villa 9");
  if (!u102 || !u205 || !uV9) return;
  const insertPost = db.prepare(`
    INSERT INTO marketing_posts (
      property_id, unit_id, title, caption, hashtags, cta_label, platforms_json,
      banner_theme, status, scheduled_for, published_at, reach_count, clicks_count, inquiries_count, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPost.run(
    u102.property_id,
    u102.id,
    "Sea Point Lock-Up-and-Go \u2014 Apt 102 Available 1 Jan",
    "Wake up steps from the Sea Point Promenade! Modern 1-bed apartment at Bayview Terraces (58 m\xB2) with secure basement parking, prepaid electricity & 24/7 access control. R 13,900/mo. DM or tap below to book a viewing this week.",
    "#SeaPointRentals #CapeTownProperty #ToLetSA #AtlanticSeaboard #PropPulseSA",
    "Book a Viewing",
    JSON.stringify(["Instagram", "Facebook", "WhatsApp Business"]),
    "emerald",
    "Published",
    "",
    "2026-12-02 09:30",
    2840,
    194,
    7,
    "Annelize van der Merwe"
  );
  insertPost.run(
    u205.property_id,
    u205.id,
    "Woodstock 1-Bed Residential Loft \u2014 Backup Inverter Included",
    "Load-shedding ready New York-style 1-bed loft at Foundry Residential Lofts, Woodstock! 72 m\xB2 double-volume residential apartment with fibre + secure bay. R 15,200/mo.",
    "#WoodstockCapeTown #WoodstockLiving #CapeTownRentals #ResidentialSA #PropPulseSA",
    "WhatsApp Agent",
    JSON.stringify(["Instagram", "LinkedIn"]),
    "indigo",
    "Published",
    "",
    "2026-12-04 11:00",
    1920,
    128,
    4,
    "Annelize van der Merwe"
  );
  insertPost.run(
    uV9.property_id,
    uV9.id,
    "Bryanston 3-Bed Cluster Villa with Private Garden & Solar",
    "Spacious 3-bedroom, 2.5-bath cluster villa in prestigious Oakwood Estate, Bryanston (190 m\xB2). Private walled garden, double garage & estate security near Bryanston Country Club. R 25,500/mo.",
    "#BryanstonRentals #SandtonLiving #JohannesburgProperty #EstateLiving #PropPulseSA",
    "Apply Online",
    JSON.stringify(["Facebook", "LinkedIn", "Property24"]),
    "amber",
    "Scheduled",
    "2026-12-09 08:30",
    "",
    0,
    0,
    0,
    "Thabo Mthembu"
  );
}
function seedAgentWorkLogs(db) {
  const count = db.prepare("SELECT COUNT(*) AS c FROM agent_work_logs").get();
  if (count.c > 0) return;
  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get();
  const thabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get();
  const marelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get();
  const findProp = db.prepare("SELECT id FROM properties WHERE name = ? LIMIT 1");
  const pBay = findProp.get("Bayview Terraces");
  const pClar = findProp.get("Claremont Heritage House");
  const pConst = findProp.get("Constantia Oaks Homestead");
  const pOak = findProp.get("Oakwood Estate");
  const pDain = findProp.get("Dainfern Valley Residence");
  const insert = db.prepare(`
    INSERT INTO agent_work_logs (
      agent_id, agent_name, property_id, work_type, title, description, outcome,
      hours_spent, work_date, visible_to_landlord, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(
    annelize?.id || 1,
    "Annelize van der Merwe",
    pClar?.id || null,
    "Leasing Milestone",
    "Leased Claremont Heritage House in 6 Days at Full Asking Rent",
    "Coordinated twilight photography, ran targeted Instagram & Property24 campaigns, hosted 5 private viewings, completed TPN/FICA vetting, and executed 12-month CPA lease with full R 57,000 trust deposit cleared.",
    "Signed R 28,500/mo lease \u2022 Zero vacancy loss",
    6.5,
    "2026-12-01",
    1,
    1
  );
  insert.run(
    annelize?.id || 1,
    "Annelize van der Merwe",
    pBay?.id || null,
    "Property Viewing",
    "Hosted 3 Back-to-Back Sea Point Viewings for Apt 102",
    "Conducted guided walkthroughs with Chlo\xE9 Vermeulen, Kagiso Maseko, and Brendan Ferreira; gathered detailed pricing & layout feedback and dispatched FICA packs to top 2 hot prospects.",
    "2 Hot Leads ready for application",
    2.5,
    "2026-12-03",
    1,
    1
  );
  insert.run(
    marelize?.id || annelize?.id || 1,
    "Marelize Joubert",
    pConst?.id || null,
    "Property Listing Prep",
    "Full Listing Staging, Photography & Social Launch \u2014 Constantia Oaks",
    "Prepared 4-bedroom Constantia homestead for market launch, coordinated garden clean-up & pool balance check, captured 24 HDR listing photos and drafted multi-channel social posts.",
    "Listing live at R 42,000/mo across 4 channels",
    4,
    "2026-12-04",
    1,
    1
  );
  insert.run(
    thabo?.id || annelize?.id || 1,
    "Thabo Mthembu",
    pOak?.id || null,
    "Maintenance Supervised",
    "Negotiated Sunsynk Solar Inverter Repair Quote & On-Site Diagnosis",
    "Met Highveld Sparks Electrical on site at Villa 4, verified F18 overload error logs, obtained competitive R 6,850 quote (saving R 1,950 vs initial estimate) and routed to Landlord Portal for sign-off.",
    "Saved owner R 1,950 \u2022 Quote ready for approval",
    2,
    "2026-12-02",
    1,
    1
  );
  insert.run(
    thabo?.id || annelize?.id || 1,
    "Thabo Mthembu",
    pDain?.id || null,
    "Inspection Completed",
    "Completed Mid-Lease Condition Walkthrough \u2014 Dainfern Valley",
    "Audited all 6 residential zones, pool pump, and estate garden perimeter with tenants Mpho & Lindiwe Molefe; confirmed property maintained in excellent condition with zero defects.",
    "100% compliant \u2022 Report archived in vault",
    1.5,
    "2026-11-29",
    1,
    0
  );
  insert.run(
    annelize?.id || 1,
    "Annelize van der Merwe",
    pBay?.id || null,
    "Landlord Report",
    "Prepared December CPA Renewal & Market Rental Benchmark",
    "Analysed 12 comparable Sea Point 2-bed rentals and presented 8.0% escalation proposal (R 19,980/mo) for Apt 301 renewal ahead of 40\u201380 business day CPA deadline.",
    "Renewal offer delivered to tenant portal",
    1.5,
    "2026-12-02",
    1,
    0
  );
}
function seedLeadsAndViewings(db) {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM leads").get();
  if (existing.count > 0) return;
  const findUnit = db.prepare("SELECT id, property_id FROM units WHERE unit_number = ? LIMIT 1");
  const u102 = findUnit.get("Apt 102");
  const u205 = findUnit.get("Loft 205");
  const uV9 = findUnit.get("Villa 9");
  const uCot = findUnit.get("Garden Cottage");
  if (!u102 || !u205 || !uV9 || !uCot) return;
  const insertLead = db.prepare(`
    INSERT INTO leads (
      full_name, email, phone, source, status, temperature, budget_min, budget_max,
      preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertViewing = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const lead1 = Number(insertLead.run(
    "Chlo\xE9 Vermeulen",
    "chloe.v@ateliercape.co.za",
    "+27 84 912 3301",
    "Property24",
    "Shown Property",
    "Hot",
    13e3,
    15500,
    "Sea Point / Green Point",
    "2027-01-01",
    u102.id,
    "2026-12-06",
    "Relocating from Gardens; wants lock-up-and-go close to promenade with secure parking.",
    "2026-11-29 10:15:00"
  ).lastInsertRowid);
  const lead2 = Number(insertLead.run(
    "Kagiso Maseko",
    "kagiso.maseko@investcap.co.za",
    "+27 82 441 7092",
    "Private Property",
    "Shown Property",
    "Hot",
    14e3,
    17e3,
    "Sea Point / Woodstock",
    "2027-01-01",
    u102.id,
    "2026-12-06",
    "Works hybrid in CBD; viewed both Apt 102 and Loft 205 \u2014 deciding over the weekend.",
    "2026-11-30 14:20:00"
  ).lastInsertRowid);
  const lead3 = Number(insertLead.run(
    "Dr. Keabetswe Mahlangu",
    "keabetswe.m@witshealth.co.za",
    "+27 82 555 8120",
    "Referral",
    "Converted",
    "Hot",
    22e3,
    28e3,
    "Bryanston / Sandton",
    "2027-01-01",
    uV9.id,
    "",
    "Loved the solar backup and estate security. Formal application submitted and now in Landlord Review.",
    "2026-11-25 09:00:00"
  ).lastInsertRowid);
  const lead4 = Number(insertLead.run(
    "Rohan Patel",
    "rohan@patelfin.co.za",
    "+27 79 305 1188",
    "WhatsApp / Direct",
    "Viewing Scheduled",
    "Warm",
    23e3,
    27e3,
    "Bryanston / Morningside",
    "2027-02-01",
    uV9.id,
    "2026-12-07",
    "Asking about pet approval for 1 medium golden retriever and fibre speed.",
    "2026-12-03 16:40:00"
  ).lastInsertRowid);
  const lead5 = Number(insertLead.run(
    "Zanele Dube",
    "zanele.dube@creativehub.co.za",
    "+27 71 890 4412",
    "Website",
    "Contacted",
    "Warm",
    9e3,
    11500,
    "Parkhurst / Greenside",
    "2027-01-15",
    uCot.id,
    "2026-12-07",
    "Very keen on Garden Cottage once interior repaint finishes next week.",
    "2026-12-04 08:30:00"
  ).lastInsertRowid);
  const lead6 = Number(insertLead.run(
    "Brendan Ferreira",
    "brendan.f@capewines.co.za",
    "+27 83 620 9931",
    "Property24",
    "Cold / Lost",
    "Cold",
    12e3,
    14e3,
    "Sea Point",
    "2027-01-01",
    u102.id,
    "",
    "Viewed Apt 102 on 1 Dec; needed 2 bedrooms for visiting parents so opted for a larger unit in Claremont.",
    "2026-11-28 11:00:00"
  ).lastInsertRowid);
  insertViewing.run(
    lead1,
    "",
    "",
    "",
    "Property24",
    u102.property_id,
    u102.id,
    "Annelize van der Merwe",
    "2026-12-03 15:30",
    "Attended",
    "Hot",
    "Loved natural light and balcony proximity to Sea Point Promenade. Requested application link.",
    "Follow up on FICA & 3-month bank statements"
  );
  insertViewing.run(
    lead2,
    "",
    "",
    "",
    "Private Property",
    u102.property_id,
    u102.id,
    "Annelize van der Merwe",
    "2026-12-02 12:00",
    "Attended",
    "Warm",
    "Liked the complex security and bay; wants to compare against Loft 205 before choosing.",
    "Check preference after second viewing"
  );
  insertViewing.run(
    lead2,
    "",
    "",
    "",
    "Private Property",
    u205.property_id,
    u205.id,
    "Annelize van der Merwe",
    "2026-12-04 10:30",
    "Attended",
    "Hot",
    "Very impressed with double-volume residential loft layout and backup inverter.",
    "Send formal rental application pack"
  );
  insertViewing.run(
    lead6,
    "",
    "",
    "",
    "Property24",
    u102.property_id,
    u102.id,
    "Annelize van der Merwe",
    "2026-12-01 16:00",
    "Attended",
    "Cold",
    "Unit condition excellent, but 1 bedroom is too small for family needs.",
    "Keep on mailing list if a 2-bed becomes vacant"
  );
  insertViewing.run(
    lead3,
    "",
    "",
    "",
    "Referral",
    uV9.property_id,
    uV9.id,
    "Annelize van der Merwe",
    "2026-11-28 14:00",
    "Attended",
    "Hot",
    "Immediately requested application form after viewing garden and solar inverter setup.",
    "Converted to formal application"
  );
  insertViewing.run(
    lead4,
    "",
    "",
    "",
    "WhatsApp / Direct",
    uV9.property_id,
    uV9.id,
    "Annelize van der Merwe",
    "2026-12-07 11:00",
    "Scheduled",
    "Pending",
    "Backup viewing scheduled in case primary applicant falls through; confirm HOA pet policy beforehand.",
    "Send MyEstate visitor gate pin 1 hour before viewing"
  );
  insertViewing.run(
    lead5,
    "",
    "",
    "",
    "Website",
    uCot.property_id,
    uCot.id,
    "Annelize van der Merwe",
    "2026-12-08 16:30",
    "Scheduled",
    "Pending",
    "First walkthrough scheduled immediately after UrbanCraft finishes repaint.",
    "Confirm keys in lockbox prior to arrival"
  );
  insertViewing.run(
    null,
    "Tanya Bothma",
    "+27 82 619 4022",
    "tanya.bothma@designlab.co.za",
    "Property24",
    u102.property_id,
    u102.id,
    "Annelize van der Merwe",
    "2026-12-09 14:00",
    "Scheduled",
    "Pending",
    "Booked via Property24 calendar request; interested in 1 Jan occupation.",
    "Meet at Bayview front security desk"
  );
  insertViewing.run(
    null,
    "Sibusiso Khumalo",
    "+27 73 911 2480",
    "sibusiso@kznlogistics.co.za",
    "WhatsApp / Direct",
    u205.property_id,
    u205.id,
    "Annelize van der Merwe",
    "2026-12-10 10:30",
    "Scheduled",
    "Pending",
    "Relocating from Durban for new tech role in Woodstock.",
    "Confirm fibre speed & parking bay allocation"
  );
}
function seedFormsDatabases(db) {
  const agencyCount = db.prepare("SELECT COUNT(*) AS c FROM agency_forms").get();
  if (agencyCount.c === 0) {
    const principal = db.prepare("SELECT id, name FROM users WHERE role = 'agency' LIMIT 1").get();
    const uploaderId = principal?.id ?? 1;
    const uploaderName = principal?.name ?? "Pieter van Zyl";
    const insertAgencyForm = db.prepare(`
      INSERT INTO agency_forms (
        uploaded_by_user_id, uploaded_by_name, title, category, audience, version,
        file_name, file_size, description, form_content, is_mandatory, download_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "PropPulse SA Standard Residential Lease Agreement (CPA Compliant)",
      "Lease & Mandate",
      "Tenant Facing",
      "v3.2",
      "PropPulse_CPA_Residential_Lease_v3.2.pdf",
      "420 KB",
      "Official South African fixed-term residential lease agreement compliant with the Consumer Protection Act (CPA) and Rental Housing Act.",
      "STANDARD RESIDENTIAL LEASE AGREEMENT (REPUBLIC OF SOUTH AFRICA)\n1. Parties: Landlord (represented by PropPulse Property Management (Pty) Ltd) & Tenant.\n2. Rental & Escalation: Monthly rental payable in advance on the 1st of each month; annual escalation as agreed in Schedule A.\n3. Section 54 Trust Deposit: Held in an interest-bearing FNB trust account for the benefit of the Tenant.\n4. CPA Cancellation: Tenant may cancel with 20 business days written notice subject to reasonable cancellation penalty.",
      1,
      48
    );
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "Exclusive Residential Letting & Management Mandate (PPRA)",
      "Lease & Mandate",
      "Landlord Facing",
      "v2.4",
      "PPRA_Exclusive_Letting_Mandate_v2.4.pdf",
      "310 KB",
      "Sole residential letting and monthly management mandate detailing commission structure, Section 54 trust handling, and maintenance auto-approval threshold.",
      "EXCLUSIVE RESIDENTIAL LETTING & MANAGEMENT MANDATE\n1. Appointment: Owner appoints PropPulse SA (PPRA FFC-2026-88412) as managing agent.\n2. Management Fee: Agreed percentage of gross monthly rental collected (excl. 15% VAT).\n3. Maintenance Threshold: Agent authorized to instruct vetted contractors up to owner auto-approve limit.\n4. FICA Compliance: Owner provides ID/Trust Resolution, Proof of Ownership, and Bank Verification Letter.",
      1,
      34
    );
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "TPN Credit Bureau & FICA Tenant Vetting Consent Form",
      "FICA & Vetting",
      "Tenant Facing",
      "v2.1",
      "TPN_FICA_Tenant_Consent_v2.1.pdf",
      "165 KB",
      "POPIA-compliant applicant consent form authorizing TPN credit bureau checks, employer verification, and previous landlord references.",
      "APPLICANT CONSENT FOR CREDIT, FICA & REFERENCE VERIFICATION (POPIA)\nI hereby authorize PropPulse SA to conduct credit inquiries via TPN Credit Bureau, verify my employment and net monthly income, and contact my current/previous landlord for rental payment history.",
      1,
      61
    );
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "Joint Ingoing & Outgoing Residential Inspection Checklist",
      "Inspections",
      "All Agents",
      "v1.8",
      "Joint_Residential_Inspection_Form_v1.8.pdf",
      "245 KB",
      "Room-by-room residential condition report per Section 5(3)(e) of the SA Rental Housing Act with sign-off blocks for Agent and Tenant.",
      "JOINT RESIDENTIAL PROPERTY INSPECTION REPORT\nSections: Entrance & Security | Lounge & Dining | Kitchen & Appliances | Bedrooms & BICs | Bathrooms & Geyser | Exterior, Garden & Parking | Meter Readings (Prepaid Electricity & Water).",
      1,
      29
    );
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "20-Business-Day CPA Breach & Arrears Notice Template",
      "Legal & Notices",
      "Internal Compliance",
      "v1.5",
      "CPA_20Day_Breach_Notice_Template_v1.5.pdf",
      "140 KB",
      "Formal Section 14 CPA statutory letter of demand for residential rental arrears exceeding 7 days.",
      "FORMAL 20-BUSINESS-DAY BREACH NOTICE (SECTION 14 CPA)\nPlease take notice that your rental account is in arrears. You are afforded 20 (twenty) business days from receipt hereof to remedy the breach in full, failing which the Landlord reserves the right to cancel the lease.",
      0,
      19
    );
    insertAgencyForm.run(
      uploaderId,
      uploaderName,
      "Landlord Trust Account Payout & FICA Verification Form",
      "Financial & Trust",
      "Landlord Facing",
      "v1.3",
      "Landlord_FICA_Bank_Verification_v1.3.pdf",
      "190 KB",
      "Required onboarding sheet capturing verified South African bank details, tax reference, and monthly remittance preferences.",
      "LANDLORD TRUST REMITTANCE & FICA VERIFICATION\nAttach stamped bank confirmation letter (< 3 months old), certified ID / Trust Deed, and municipal rates account reference for monthly statement reconciliation.",
      0,
      22
    );
  }
  const personalCount = db.prepare("SELECT COUNT(*) AS c FROM agent_personal_forms").get();
  if (personalCount.c === 0) {
    const agent1 = db.prepare("SELECT id FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get();
    const landlord1 = db.prepare("SELECT id FROM users WHERE role = 'landlord' ORDER BY id ASC LIMIT 1").get();
    const tenant1 = db.prepare("SELECT id FROM users WHERE role = 'tenant' ORDER BY id ASC LIMIT 1").get();
    if (agent1 && landlord1 && tenant1) {
      const insertPersonal = db.prepare(`
        INSERT INTO agent_personal_forms (
          created_by_agent_id, target_user_id, target_role, title, category,
          file_name, file_size, form_content, tags
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertPersonal.run(
        agent1.id,
        landlord1.id,
        "landlord",
        "Custom Renewal & Garden Service Addendum \u2014 Hendrik Botha",
        "Mandate Addendum",
        "Botha_Personal_Renewal_Addendum.pdf",
        "134 KB",
        "Private agent working form for Hendrik Botha: Agreed 7.5% escalation cap on renewal for Bayview Terraces units and preferred garden/pool contractor contact list.",
        "renewal,cap,preferred-landlord"
      );
      insertPersonal.run(
        agent1.id,
        tenant1.id,
        "tenant",
        "Personal Pet & Key Handover Checklist \u2014 Thabo Mokoena",
        "Handover Checklist",
        "Mokoena_Key_Remote_Handover.pdf",
        "98 KB",
        "2x front security tags, 1x basement gate remote, 2x unit keys handed over. Prepaid electricity meter confirmed working at 420 kWh.",
        "keys,handover,private-note"
      );
    }
  }
}
function balanceAgentPropertyAssignments(db) {
  const annelize = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get();
  const thabo = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get();
  const marelize = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get();
  if (!annelize || !thabo || !marelize) return;
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Bayview Terraces', 'Foundry Residential Lofts', 'Claremont Heritage House')
  `).run(annelize.id);
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Jacaranda Corner', 'Waterkloof Ridge Family Home', 'Dainfern Valley Residence')
  `).run(thabo.id);
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Oakwood Estate', 'Constantia Oaks Homestead', 'Umhlanga Coastal Villa')
  `).run(marelize.id);
  db.prepare(`
    UPDATE property_viewings
    SET agent_name = COALESCE((SELECT u.name FROM properties p JOIN users u ON u.id = p.assigned_agent_id WHERE p.id = property_viewings.property_id), agent_name)
  `).run();
  const thaboWork = db.prepare("SELECT COUNT(*) AS c FROM agent_work_logs WHERE agent_id = ?").get(thabo.id);
  if (thaboWork.c === 0) {
    const pDain = db.prepare("SELECT id FROM properties WHERE name = 'Dainfern Valley Residence' LIMIT 1").get();
    const pWat = db.prepare("SELECT id FROM properties WHERE name = 'Waterkloof Ridge Family Home' LIMIT 1").get();
    const insertWork = db.prepare(`
      INSERT INTO agent_work_logs (agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome, hours_spent, work_date, visible_to_landlord, featured)
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    if (pDain) {
      insertWork.run(thabo.id, thabo.name, pDain.id, "Lease Renewal", "Dainfern Valley Annual HOA & Lease Review", "Completed annual rental market benchmark and HOA compliance check with Molefe family.", "Confirmed on-time R37,900/mo collection & renewal pipeline", 2.5, "2026-12-04");
    }
    if (pWat) {
      insertWork.run(thabo.id, thabo.name, pWat.id, "Marketing Campaign", "Waterkloof Ridge Executive Home Launch", "Photographed 4-bed boomed residence and launched Property24 & LinkedIn campaign for relocating embassy families.", "6 qualified inquiries booked in first 48 hours", 3, "2026-12-06");
    }
  }
  const marelizeWork = db.prepare("SELECT COUNT(*) AS c FROM agent_work_logs WHERE agent_id = ?").get(marelize.id);
  if (marelizeWork.c === 0) {
    const pConst = db.prepare("SELECT id FROM properties WHERE name = 'Constantia Oaks Homestead' LIMIT 1").get();
    const pUmh = db.prepare("SELECT id FROM properties WHERE name = 'Umhlanga Coastal Villa' LIMIT 1").get();
    const insertWork = db.prepare(`
      INSERT INTO agent_work_logs (agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome, hours_spent, work_date, visible_to_landlord, featured)
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    if (pConst) {
      insertWork.run(marelize.id, marelize.name, pConst.id, "Property Viewing", "Private Luxury Walkthroughs \u2014 Constantia Oaks", "Hosted 3 pre-vetted corporate relocation viewings for 4-bed Constantia homestead with solar & borehole tour.", "2 hot corporate leads preparing FICA packs", 3.5, "2026-12-05");
    }
    if (pUmh) {
      insertWork.run(marelize.id, marelize.name, pUmh.id, "Property Inspection", "Pre-Letting Coastal Readiness Audit \u2014 Umhlanga Villa", "Inspected ocean-facing decking, pool pump, and sea-air aluminium sliders ahead of summer lease launch.", "Listing ready at R38,500/mo with zero snags", 2, "2026-12-06");
    }
  }
}
function seedVerifiedDemoLandlord(db) {
  let sophia = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'sophia@vanzylverified.co.za'").get();
  if (!sophia) {
    const res = db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
        emergency_contact_name, emergency_contact_phone
      ) VALUES (
        'landlord', 'Sophia van Zyl', 'sophia@vanzylverified.co.za', 'demo123', '+27 82 554 9102',
        'IT 4412/2019', 'Verified', 'SV', 'Van Zyl Verified Residential Trust', '9088341205',
        'FNB Private Wealth', '**** 8842', 8.0, 3500, 'Johan van Zyl', '+27 82 554 9103'
      )
    `).run();
    sophia = { id: Number(res.lastInsertRowid) };
    db.prepare("UPDATE properties SET landlord_id = ? WHERE name = 'Claremont Heritage House'").run(sophia.id);
    db.prepare(`
      UPDATE leases SET landlord_id = ?
      WHERE unit_id IN (SELECT u.id FROM units u JOIN properties p ON p.id = u.property_id WHERE p.name = 'Claremont Heritage House')
    `).run(sophia.id);
    db.prepare(`
      UPDATE landlord_statements SET landlord_id = ?
      WHERE statement_number = 'STMT-2026-12-KRUGER'
    `).run(sophia.id);
  }
  const agentRow = db.prepare(`
    SELECT ag.id, ag.name
    FROM properties p
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE p.landlord_id = ?
    ORDER BY p.id ASC
    LIMIT 1
  `).get(sophia.id) || db.prepare("SELECT id, name FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get();
  const agentId = agentRow?.id ?? null;
  const agentName = agentRow?.name ?? "Annelize van der Merwe";
  const verifiedForms = [
    {
      form_key: "letting_mandate",
      form_title: "Signed Residential Letting & Management Mandate (PPRA)",
      description: "Authorizes PropPulse SA to market, vet tenants, collect rental into our Section 54 trust account, and manage your property.",
      file_name: "PPRA_Letting_Mandate_VanZylTrust_Signed.pdf",
      reference_note: "Signed mandate on file for Claremont Heritage House (8% management fee)."
    },
    {
      form_key: "fica_id_trust",
      form_title: "Certified South African ID / Trust Resolution (FICA)",
      description: "Certified copy of owner ID/Passport (and Trust Deed / Company CK resolution if owned by an entity).",
      file_name: "FICA_ID_and_TrustDeed_IT4412_2019.pdf",
      reference_note: "Master of the High Court Letters of Authority & certified trustee ID verified."
    },
    {
      form_key: "proof_of_ownership",
      form_title: "Proof of Property Ownership / Municipal Rates Account",
      description: "Latest municipal rates & taxes statement or title deed confirming legal ownership of the managed residential property.",
      file_name: "CoCT_Rates_Statement_Claremont_Nov2026.pdf",
      reference_note: "City of Cape Town municipal rates account matches Deed of Transfer."
    },
    {
      form_key: "bank_verification",
      form_title: "Stamped Bank Account Confirmation Letter",
      description: "Bank-stamped account verification (< 3 months old) required before monthly rental payouts can be disbursed.",
      file_name: "FNB_PrivateWealth_BankConfirmation_8842.pdf",
      reference_note: "Stamped FNB Private Wealth trust payout confirmation letter (< 30 days old)."
    },
    {
      form_key: "tax_vat_confirmation",
      form_title: "SARS Income Tax & POPIA Consent Form",
      description: "Tax reference confirmation and signed POPIA data processing authorization for landlord statements and compliance.",
      file_name: "SARS_TaxRef_and_POPIA_Consent_VanZyl.pdf",
      reference_note: "SARS ref 9088341205 & POPIA owner processing consent signed."
    }
  ];
  const insertForm = db.prepare(`
    INSERT OR IGNORE INTO landlord_onboarding_forms (
      landlord_id, assigned_agent_id, form_key, form_title, description, status,
      file_name, reference_note, submitted_at, verified_by_name, verified_at
    ) VALUES (?, ?, ?, ?, ?, 'Verified', ?, ?, '2026-11-28 09:15:00', ?, '2026-11-28 11:40:00')
  `);
  for (const f of verifiedForms) {
    insertForm.run(sophia.id, agentId, f.form_key, f.form_title, f.description, f.file_name, f.reference_note, agentName);
  }
}
function seedVerifiedDemoTenant(db) {
  const liam = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'liam.oconnor@atlanticdev.co.za'").get();
  if (!liam) return;
  const agentRow = db.prepare(`
    SELECT ag.id, ag.name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE l.tenant_id = ?
    ORDER BY l.id DESC
    LIMIT 1
  `).get(liam.id) || db.prepare("SELECT id, name FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get();
  const agentId = agentRow?.id ?? null;
  const agentName = agentRow?.name ?? "Annelize van der Merwe";
  const verifiedForms = [
    {
      form_key: "fica_id_passport",
      form_title: "Certified South African ID / Passport (FICA)",
      description: "Certified copy of your SA ID or valid passport & residency permit for FICA tenant verification.",
      file_name: "FICA_ID_LiamOConnor_Certified.pdf",
      reference_note: "Certified copy verified against original ID during viewing."
    },
    {
      form_key: "proof_of_income",
      form_title: "Latest 3 Months Payslips & Employment Letter",
      description: "Most recent 3 months payslips and employer confirmation letter verifying monthly net income.",
      file_name: "AtlanticDev_Payslips_Sep_Nov2026_Liam.pdf",
      reference_note: "Income ratio 3.4x monthly rent confirmed by HR."
    },
    {
      form_key: "bank_statements",
      form_title: "3 Months Bank-Stamped Statements",
      description: "Official bank-stamped statements (< 3 months old) confirming salary deposits and affordability.",
      file_name: "FNB_3Month_BankStatements_LiamOConnor.pdf",
      reference_note: "Bank-stamped statements verified with zero returned debit orders."
    },
    {
      form_key: "signed_lease_agreement",
      form_title: "Signed Residential Lease & House Rules",
      description: "Countersigned residential lease agreement, deposit schedule, and body corporate / estate conduct rules.",
      file_name: "Signed_Residential_Lease_Bayview_A204.pdf",
      reference_note: "Countersigned lease and conduct rules filed."
    },
    {
      form_key: "popia_credit_consent",
      form_title: "TPN Credit Check & POPIA Consent Form",
      description: "Signed authorization for TPN credit/rental bureau vetting and POPIA personal data processing.",
      file_name: "TPN_Credit_and_POPIA_Consent_Liam.pdf",
      reference_note: "TPN score 89/100 (Good Standing) & POPIA consent signed."
    }
  ];
  const insertForm = db.prepare(`
    INSERT OR IGNORE INTO tenant_onboarding_forms (
      tenant_id, assigned_agent_id, form_key, form_title, description, status,
      file_name, reference_note, submitted_at, verified_by_name, verified_at
    ) VALUES (?, ?, ?, ?, ?, 'Verified', ?, ?, '2026-11-20 10:00:00', ?, '2026-11-20 14:30:00')
  `);
  for (const f of verifiedForms) {
    insertForm.run(liam.id, agentId, f.form_key, f.form_title, f.description, f.file_name, f.reference_note, agentName);
  }
}
function seedSeeffHermanusAgency(db) {
  const existingSettings = db.prepare("SELECT id FROM agency_settings WHERE id = 2").get();
  if (!existingSettings) {
    db.prepare(`
      INSERT INTO agency_settings (
        id, agency_name, trading_as, ppra_ffc_number, ppra_ffc_expiry, vat_number,
        trust_bank_name, trust_account_number, default_commission_pct, default_escalation_pct,
        default_auto_approve_limit, headquarters, principal_email
      ) VALUES (
        2, 'Seeff Properties Hermanus (Pty) Ltd', 'Seeff Hermanus', 'FFC-2026-SEEFF-HM', '2027-12-31',
        '', 'First National Bank (FNB)', 'Pending Trust Setup', 8.5, 8.0, 2500.0,
        'Hermanus, Overberg, Western Cape', 'principal@seeffhermanus.co.za'
      )
    `).run();
  }
  const existingPrincipal = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'principal@seeffhermanus.co.za'").get();
  if (!existingPrincipal) {
    db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
        branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
      ) VALUES (
        'agency', 'Seeff Hermanus Principal', 'principal@seeffhermanus.co.za', 'demo123', '+27 28 312 1110',
        'FFC-2026-SEEFF-HM', 'Verified', 'SH', 'Seeff Hermanus', '', 'FNB', '', 8.5, 2500,
        'Hermanus', 100.0, 0, '2027-12-31', 2
      )
    `).run();
  }
  const seeffAgents = [
    { name: "Chant\xE9 Louw", email: "chante@seeffhermanus.co.za", phone: "+27 82 610 2101", ffc: "FFC-2026-HM-01", initials: "CL" },
    { name: "Francois Botha", email: "francois@seeffhermanus.co.za", phone: "+27 82 610 2102", ffc: "FFC-2026-HM-02", initials: "FB" },
    { name: "Zanele Dlamini", email: "zanele@seeffhermanus.co.za", phone: "+27 82 610 2103", ffc: "FFC-2026-HM-03", initials: "ZD" },
    { name: "Johan Visser", email: "johan@seeffhermanus.co.za", phone: "+27 82 610 2104", ffc: "FFC-2026-HM-04", initials: "JV" },
    { name: "Mariska Nel", email: "mariska@seeffhermanus.co.za", phone: "+27 82 610 2105", ffc: "FFC-2026-HM-05", initials: "MN" }
  ];
  const checkAgent = db.prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)");
  const insertAgent = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
      branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    ) VALUES (
      'agent', ?, ?, 'demo123', ?, ?, 'Verified', ?,
      'Seeff Hermanus', '', 'FNB', '', 8.5, 2500,
      'Hermanus', 60.0, 15000, '2027-12-31', 2
    )
  `);
  for (const ag of seeffAgents) {
    if (!checkAgent.get(ag.email)) {
      insertAgent.run(ag.name, ag.email, ag.phone, ag.ffc, ag.initials);
    }
  }
}

// server/db.ts
var DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : process.env.VERCEL ? path.join(os.tmpdir(), "proppulse-data") : path.resolve(process.cwd(), "data");
var DB_PATH = path.join(DATA_DIR, "rentals.db");
var dbInstance = null;
function getDb() {
  if (!dbInstance) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  }
  return dbInstance;
}
function migrateLeadsAndViewings(db) {
  const leadCols = db.prepare("PRAGMA table_info(leads)").all();
  if (!leadCols.some((c) => c.name === "temperature")) {
    db.exec("ALTER TABLE leads ADD COLUMN temperature TEXT NOT NULL DEFAULT 'Warm' CHECK(temperature IN ('Hot', 'Warm', 'Cold'));");
    db.exec("UPDATE leads SET temperature = 'Cold' WHERE status = 'Cold / Lost';");
    db.exec("UPDATE leads SET temperature = 'Hot' WHERE id IN (SELECT lead_id FROM property_viewings WHERE interest_level = 'Hot' AND lead_id IS NOT NULL);");
  }
  const pvCols = db.prepare("PRAGMA table_info(property_viewings)").all();
  if (!pvCols.some((c) => c.name === "prospect_name")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(`
      CREATE TABLE property_viewings_new (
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
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO property_viewings_new (
        id, lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action, created_at
      )
      SELECT id, lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action, created_at
      FROM property_viewings;
      DROP TABLE property_viewings;
      ALTER TABLE property_viewings_new RENAME TO property_viewings;
    `);
    db.exec("PRAGMA foreign_keys = ON;");
  }
}
function migrateAgencySchema(db) {
  const userCols = db.prepare("PRAGMA table_info(users)").all();
  if (!userCols.some((c) => c.name === "branch")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(`
      CREATE TABLE users_new (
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
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users_new (
        id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
        maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
        emergency_contact_name, emergency_contact_phone, created_at
      )
      SELECT id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
             entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
             maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
             emergency_contact_name, emergency_contact_phone, created_at
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.exec("PRAGMA foreign_keys = ON;");
  }
  const propCols = db.prepare("PRAGMA table_info(properties)").all();
  if (!propCols.some((c) => c.name === "assigned_agent_id")) {
    db.exec("ALTER TABLE properties ADD COLUMN assigned_agent_id INTEGER REFERENCES users(id);");
  }
}
function migrateViewingApplicationLinks(db) {
  const appCols = db.prepare("PRAGMA table_info(applications)").all();
  if (!appCols.some((c) => c.name === "lead_id")) {
    db.exec("ALTER TABLE applications ADD COLUMN lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL;");
  }
  if (!appCols.some((c) => c.name === "viewing_id")) {
    db.exec("ALTER TABLE applications ADD COLUMN viewing_id INTEGER REFERENCES property_viewings(id) ON DELETE SET NULL;");
  }
  const pvCols = db.prepare("PRAGMA table_info(property_viewings)").all();
  if (!pvCols.some((c) => c.name === "application_id")) {
    db.exec("ALTER TABLE property_viewings ADD COLUMN application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL;");
  }
  const unlinkedApps = db.prepare("SELECT id, unit_id, applicant_name, applicant_email, viewing_date FROM applications WHERE viewing_id IS NULL").all();
  for (const app2 of unlinkedApps) {
    const match = db.prepare(`
      SELECT pv.id AS viewing_id, pv.lead_id
      FROM property_viewings pv
      LEFT JOIN leads ld ON ld.id = pv.lead_id
      WHERE (
        LOWER(COALESCE(ld.email, pv.prospect_email)) = LOWER(?)
        OR LOWER(COALESCE(ld.full_name, pv.prospect_name)) = LOWER(?)
      )
      ORDER BY CASE WHEN pv.unit_id = ? THEN 1 ELSE 2 END, pv.viewing_date DESC
      LIMIT 1
    `).get(app2.applicant_email, app2.applicant_name, app2.unit_id);
    if (match) {
      db.prepare("UPDATE applications SET viewing_id = ?, lead_id = COALESCE(lead_id, ?) WHERE id = ?").run(match.viewing_id, match.lead_id, app2.id);
      db.prepare("UPDATE property_viewings SET application_id = COALESCE(application_id, ?) WHERE id = ?").run(app2.id, match.viewing_id);
    }
  }
}
function migrateFormsGoogleDrive(db) {
  const personalCols = db.prepare("PRAGMA table_info(agent_personal_forms)").all();
  if (!personalCols.some((c) => c.name === "google_drive_url")) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_url TEXT NOT NULL DEFAULT '';");
  }
  if (!personalCols.some((c) => c.name === "google_drive_file_id")) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_file_id TEXT NOT NULL DEFAULT '';");
  }
  if (!personalCols.some((c) => c.name === "google_drive_synced_at")) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_synced_at TEXT NOT NULL DEFAULT '';");
  }
  const agencyCols = db.prepare("PRAGMA table_info(agency_forms)").all();
  if (!agencyCols.some((c) => c.name === "google_drive_url")) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_url TEXT NOT NULL DEFAULT '';");
  }
  if (!agencyCols.some((c) => c.name === "google_drive_file_id")) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_file_id TEXT NOT NULL DEFAULT '';");
  }
  if (!agencyCols.some((c) => c.name === "google_drive_synced_at")) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_synced_at TEXT NOT NULL DEFAULT '';");
  }
  const llFormCols = db.prepare("PRAGMA table_info(landlord_onboarding_forms)").all();
  if (llFormCols.length > 0 && !llFormCols.some((c) => c.name === "assigned_agent_id")) {
    db.exec("ALTER TABLE landlord_onboarding_forms ADD COLUMN assigned_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL;");
  }
}
function migrateLeaseTrust(db) {
  const cols = db.prepare("PRAGMA table_info(leases)").all();
  if (cols.length > 0 && !cols.some((c) => c.name === "deposit_interest_last_accrued_period")) {
    db.exec("ALTER TABLE leases ADD COLUMN deposit_interest_last_accrued_period TEXT NOT NULL DEFAULT '';");
  }
}
function migrateMultiAgency(db) {
  const tablesToCheck = ["users", "properties", "leads", "agency_forms", "contractors"];
  for (const tbl of tablesToCheck) {
    const cols = db.prepare(`PRAGMA table_info(${tbl})`).all();
    if (cols.length > 0 && !cols.some((c) => c.name === "agency_id")) {
      db.exec(`ALTER TABLE ${tbl} ADD COLUMN agency_id INTEGER NOT NULL DEFAULT 1;`);
    }
  }
  const ddl = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'agency_settings'").get();
  if (ddl?.sql && ddl.sql.includes("CHECK(id = 1)")) {
    db.exec(`
      CREATE TABLE agency_settings_new (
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
      INSERT INTO agency_settings_new SELECT * FROM agency_settings;
      DROP TABLE agency_settings;
      ALTER TABLE agency_settings_new RENAME TO agency_settings;
    `);
  }
}
function initDb() {
  const db = getDb();
  createSchema(db);
  migrateAgencySchema(db);
  migrateLeadsAndViewings(db);
  migrateViewingApplicationLinks(db);
  migrateFormsGoogleDrive(db);
  migrateLeaseTrust(db);
  migrateMultiAgency(db);
  const countRow = db.prepare("SELECT COUNT(*) AS count FROM users").get();
  if (countRow.count === 0) {
    seedDatabase(db);
    migrateViewingApplicationLinks(db);
  } else {
    seedLeadsAndViewings(db);
    seedAgencyPortal(db);
    seedAdditionalResidentialHouses(db);
    seedResidentialHouseLandlords(db);
    seedMarketingData(db);
    seedAgentWorkLogs(db);
    seedFormsDatabases(db);
    balanceAgentPropertyAssignments(db);
    seedVerifiedDemoLandlord(db);
    seedVerifiedDemoTenant(db);
    seedSeeffHermanusAgency(db);
    migrateViewingApplicationLinks(db);
  }
  return db;
}
function resetDemoDb() {
  const db = getDb();
  db.exec("PRAGMA foreign_keys = OFF;");
  const tables = [
    "activity_logs",
    "maintenance_quotes",
    "agent_invitations",
    "tenant_onboarding_forms",
    "landlord_onboarding_forms",
    "google_drive_connections",
    "agency_forms",
    "agent_personal_forms",
    "prospect_doc_submissions",
    "property_share_links",
    "agent_work_logs",
    "marketing_posts",
    "social_accounts",
    "agency_settings",
    "property_viewings",
    "leads",
    "documents",
    "announcements",
    "messages",
    "inspection_items",
    "inspections",
    "maintenance_tickets",
    "contractors",
    "landlord_statements",
    "payments",
    "invoices",
    "leases",
    "applications",
    "compliance_certificates",
    "units",
    "properties",
    "users"
  ];
  for (const table of tables) {
    db.exec(`DROP TABLE IF EXISTS ${table};`);
  }
  db.exec("PRAGMA foreign_keys = ON;");
  createSchema(db);
  seedDatabase(db);
  migrateViewingApplicationLinks(db);
  return db;
}
function logAgencyActivity(agencyId, actor, category, title, detail = "") {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO activity_logs (agency_id, actor_user_id, actor_name, actor_role, category, title, detail)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(agencyId || 1, actor.id ?? null, actor.name, actor.role, category, title, detail);
  } catch {
  }
}

// server/middleware.ts
function attachUser(req, res, next) {
  const rawHeader = req.header("x-user-id");
  const userId = rawHeader ? Number(rawHeader) : 1;
  if (!Number.isInteger(userId) || userId <= 0) {
    res.status(401).json({ error: "Invalid X-User-Id header" });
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
  `).get(userId);
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }
  req.currentUser = user;
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    const allowed = roles.includes("agent") && !roles.includes("agency") ? [...roles, "agency"] : roles;
    if (!req.currentUser || !allowed.includes(req.currentUser.role)) {
      res.status(403).json({ error: "Forbidden for current portal role" });
      return;
    }
    next();
  };
}

// server/routes/auth.ts
import { Router } from "express";
var authRouter = Router();
authRouter.get("/personas", (_req, res) => {
  const db = getDb();
  const users = db.prepare(`
    SELECT u.id, u.role, u.name, u.email, u.avatar_initials, u.entity_name, u.phone, u.branch, COALESCE(u.agency_id, 1) AS agency_id,
      CASE
        WHEN u.role = 'agency' THEN (SELECT COUNT(*) FROM properties p WHERE p.agency_id = COALESCE(u.agency_id, 1))
        WHEN u.role = 'agent' THEN (SELECT COUNT(*) FROM properties p WHERE p.assigned_agent_id = u.id)
        ELSE (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id)
      END AS property_count,
      (SELECT p.name || ' \u2014 ' || un.unit_number
       FROM leases l
       JOIN units un ON un.id = l.unit_id
       JOIN properties p ON p.id = un.property_id
       WHERE l.tenant_id = u.id AND l.status != 'Ended'
       LIMIT 1) AS active_unit_label,
      CASE
        WHEN u.role = 'landlord' THEN (
          SELECT CASE WHEN COUNT(*) >= 5 AND SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) >= 5 THEN 1 ELSE 0 END
          FROM landlord_onboarding_forms lof
          WHERE lof.landlord_id = u.id
        )
        WHEN u.role = 'tenant' THEN (
          SELECT CASE WHEN COUNT(*) >= 5 AND SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) >= 5 THEN 1 ELSE 0 END
          FROM tenant_onboarding_forms tof
          WHERE tof.tenant_id = u.id
        )
        ELSE 1
      END AS onboarding_verified
    FROM users u
    ORDER BY CASE u.role WHEN 'agency' THEN 1 WHEN 'agent' THEN 2 WHEN 'landlord' THEN 3 ELSE 4 END,
      onboarding_verified DESC,
      u.id ASC
  `).all();
  const agencies = db.prepare(`
    SELECT s.id, s.agency_name, s.trading_as, s.headquarters, s.principal_email,
      (SELECT COUNT(*) FROM users u WHERE u.role = 'agent' AND COALESCE(u.agency_id, 1) = s.id) AS agent_count,
      (SELECT COUNT(*) FROM properties p WHERE COALESCE(p.agency_id, 1) = s.id) AS property_count
    FROM agency_settings s
    ORDER BY s.id ASC
  `).all();
  res.json({ personas: users, agencies });
});
var ROLE_LABELS = {
  agency: "Agency Principal",
  agent: "Managing Agent",
  landlord: "Landlord",
  tenant: "Tenant"
};
authRouter.post("/agency-signin", (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    res.status(400).json({ error: "Agency code or email and password are required" });
    return;
  }
  if (password !== "demo123") {
    res.status(401).json({ error: "Invalid agency password (demo password is demo123)" });
    return;
  }
  const raw = identifier.trim().toLowerCase();
  const db = getDb();
  let matchedAgencyId = null;
  if (raw === "proppulse" || raw === "proppulse-sa" || raw === "proppulse sa" || raw === "pieter@proppulse.co.za") {
    matchedAgencyId = 1;
  } else if (raw === "seeff" || raw === "seeff-hermanus" || raw === "seeff hermanus" || raw === "hermanus" || raw === "principal@seeffhermanus.co.za") {
    matchedAgencyId = 2;
  } else {
    const bySettings = db.prepare(`
      SELECT id FROM agency_settings
      WHERE LOWER(principal_email) = ? OR LOWER(trading_as) = ? OR LOWER(agency_name) = ?
      LIMIT 1
    `).get(raw, raw, raw);
    if (bySettings) {
      matchedAgencyId = bySettings.id;
    } else {
      const byUser = db.prepare(`
        SELECT COALESCE(agency_id, 1) AS agency_id
        FROM users
        WHERE LOWER(email) = ?
        LIMIT 1
      `).get(raw);
      if (byUser) matchedAgencyId = byUser.agency_id;
    }
  }
  if (!matchedAgencyId) {
    res.status(401).json({ error: "Agency not found. Enter your agency code (e.g. seeff-hermanus or proppulse) or agency email." });
    return;
  }
  const agency = db.prepare(`
    SELECT s.id, s.agency_name, s.trading_as, s.headquarters, s.principal_email,
      (SELECT COUNT(*) FROM users u WHERE u.role = 'agent' AND COALESCE(u.agency_id, 1) = s.id) AS agent_count,
      (SELECT COUNT(*) FROM properties p WHERE COALESCE(p.agency_id, 1) = s.id) AS property_count
    FROM agency_settings s
    WHERE s.id = ?
  `).get(matchedAgencyId);
  if (!agency) {
    res.status(404).json({ error: "Agency workspace not configured" });
    return;
  }
  res.json({ agency });
});
authRouter.post("/login", (req, res) => {
  const { email, password, expectedRole, expectedAgencyId } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }
  const db = getDb();
  const user = db.prepare(`
    SELECT id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
           entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
           maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
           emergency_contact_name, emergency_contact_phone, branch, COALESCE(agency_id, 1) AS agency_id
    FROM users WHERE LOWER(email) = LOWER(?)
  `).get(email.trim());
  if (!user || user.password !== password) {
    res.status(401).json({ error: "Invalid email or password (demo password is demo123)" });
    return;
  }
  if (expectedAgencyId && Number(user.agency_id || 1) !== Number(expectedAgencyId)) {
    const userAgency = db.prepare("SELECT trading_as FROM agency_settings WHERE id = ?").get(Number(user.agency_id || 1));
    const targetAgency = db.prepare("SELECT trading_as FROM agency_settings WHERE id = ?").get(Number(expectedAgencyId));
    const userAgencyName = userAgency?.trading_as || `Agency #${Number(user.agency_id || 1)}`;
    const targetAgencyName = targetAgency?.trading_as || `Agency #${Number(expectedAgencyId)}`;
    res.status(403).json({
      error: `Access denied: ${String(user.name)} belongs to ${userAgencyName} and cannot sign in on the ${targetAgencyName} portal.`
    });
    return;
  }
  if (expectedRole && String(user.role) !== expectedRole) {
    const actualLabel = ROLE_LABELS[String(user.role)] || String(user.role);
    const targetLabel = ROLE_LABELS[expectedRole] || expectedRole;
    res.status(403).json({
      error: `Access denied: ${String(user.name)} is registered as a ${actualLabel} and cannot sign in to the ${targetLabel} portal.`
    });
    return;
  }
  const { password: _removed, ...safeUser } = user;
  void _removed;
  res.json({ user: safeUser });
});
authRouter.get("/me", attachUser, (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let unreadMessages = 0;
  let pendingMaintenanceApprovals = 0;
  let unpaidInvoices = 0;
  let unsignedInspections = 0;
  let pendingApplications = 0;
  let activeLeads = 0;
  let upcomingViewings = 0;
  let pendingLandlordVerifications = 0;
  let pendingTenantVerifications = 0;
  if (user.role === "agency") {
    const aid = user.agency_id || 1;
    unreadMessages = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM messages m
      LEFT JOIN properties p ON p.id = m.property_id
      LEFT JOIN users pu ON pu.id = m.participant_user_id
      WHERE m.is_read_by_agent = 0 AND COALESCE(p.agency_id, pu.agency_id, 1) = ?
    `).get(aid).c);
    pendingMaintenanceApprovals = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
    `).get(aid).c);
    unpaidInvoices = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units u ON u.id = l.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND i.status IN ('Unpaid', 'Overdue', 'Partially Paid')
    `).get(aid).c);
    unsignedInspections = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN units u ON u.id = i.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND i.status IN ('Scheduled', 'Awaiting Tenant Sign-Off')
    `).get(aid).c);
    pendingApplications = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.agency_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')
    `).get(aid).c);
    activeLeads = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM leads
      WHERE agency_id = ? AND status NOT IN ('Converted', 'Cold / Lost')
    `).get(aid).c);
    upcomingViewings = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM property_viewings pv
      JOIN properties p ON p.id = pv.property_id
      WHERE p.agency_id = ? AND pv.status = 'Scheduled'
    `).get(aid).c);
  } else if (user.role === "agent") {
    unreadMessages = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM messages m
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE m.is_read_by_agent = 0 AND (p.assigned_agent_id = ? OR m.sender_user_id = ?)
    `).get(user.id, user.id).c);
    pendingMaintenanceApprovals = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
    `).get(user.id).c);
    unpaidInvoices = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units u ON u.id = l.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Unpaid', 'Overdue', 'Partially Paid')
    `).get(user.id).c);
    unsignedInspections = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN units u ON u.id = i.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Scheduled', 'Awaiting Tenant Sign-Off')
    `).get(user.id).c);
    pendingApplications = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.assigned_agent_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')
    `).get(user.id).c);
    activeLeads = Number(db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.status NOT IN ('Converted', 'Cold / Lost')
        AND (
          pp.assigned_agent_id = ?
          OR EXISTS (
            SELECT 1 FROM property_viewings pv
            JOIN properties vp ON vp.id = pv.property_id
            WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?
          )
        )
    `).get(user.id, user.id).c);
    upcomingViewings = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM property_viewings pv
      JOIN properties p ON p.id = pv.property_id
      WHERE p.assigned_agent_id = ? AND pv.status = 'Scheduled'
    `).get(user.id).c);
    pendingLandlordVerifications = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM landlord_onboarding_forms
      WHERE assigned_agent_id = ? AND status = 'Submitted'
    `).get(user.id).c);
    pendingTenantVerifications = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM tenant_onboarding_forms
      WHERE assigned_agent_id = ? AND status = 'Submitted'
    `).get(user.id).c);
  } else if (user.role === "landlord") {
    unreadMessages = Number(db.prepare("SELECT COUNT(*) AS c FROM messages WHERE participant_user_id = ? AND is_read_by_participant = 0").get(user.id).c);
    pendingMaintenanceApprovals = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM maintenance_tickets mt
      JOIN units u ON u.id = mt.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ? AND mt.landlord_approval_status = 'Pending'
    `).get(user.id).c);
    pendingApplications = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM applications a
      JOIN units u ON u.id = a.unit_id
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ? AND a.stage = 'Landlord Review'
    `).get(user.id).c);
  } else {
    unreadMessages = Number(db.prepare("SELECT COUNT(*) AS c FROM messages WHERE participant_user_id = ? AND is_read_by_participant = 0").get(user.id).c);
    unpaidInvoices = Number(db.prepare("SELECT COUNT(*) AS c FROM invoices WHERE tenant_id = ? AND status IN ('Unpaid', 'Overdue', 'Partially Paid')").get(user.id).c);
    unsignedInspections = Number(db.prepare(`
      SELECT COUNT(*) AS c FROM inspections i
      JOIN leases l ON l.id = i.lease_id
      WHERE l.tenant_id = ? AND i.status = 'Awaiting Tenant Sign-Off' AND i.tenant_signed = 0
    `).get(user.id).c);
  }
  res.json({
    user,
    badges: {
      unreadMessages,
      pendingMaintenanceApprovals,
      unpaidInvoices,
      unsignedInspections,
      pendingApplications,
      activeLeads,
      upcomingViewings,
      pendingLandlordVerifications,
      pendingTenantVerifications
    }
  });
});
authRouter.post("/reset-demo", (_req, res) => {
  resetDemoDb();
  res.json({ ok: true, message: "Demo database reset to clean South African portfolio state." });
});

// server/routes/dashboard.ts
import { Router as Router2 } from "express";
var dashboardRouter = Router2();
dashboardRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  if (user.role === "agent") {
    const assignedProps = db.prepare("SELECT id, name, suburb, city FROM properties WHERE assigned_agent_id = ? ORDER BY name ASC").all(user.id);
    const totalProperties = assignedProps.length;
    const unitStats = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied,
        SUM(CASE WHEN un.status = 'Vacant' THEN 1 ELSE 0 END) AS vacant,
        SUM(CASE WHEN un.status = 'Under Application' THEN 1 ELSE 0 END) AS under_application,
        SUM(CASE WHEN un.status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance
      FROM units un
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
    `).get(user.id);
    const currentPeriod = "2026-12";
    const mtdRow = db.prepare(`
      SELECT
        COALESCE(SUM(i.total_amount), 0) AS billed,
        COALESCE(SUM(i.amount_paid), 0) AS collected
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.billing_period = ?
    `).get(user.id, currentPeriod);
    const arrearsRow = db.prepare(`
      SELECT
        COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS total_arrears,
        COUNT(*) AS overdue_accounts
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0
    `).get(user.id);
    const trustRow = db.prepare(`
      SELECT
        COALESCE(SUM(l.deposit_principal), 0) AS principal,
        COALESCE(SUM(l.deposit_interest_accrued), 0) AS interest
      FROM leases l
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
    `).get(user.id);
    const commRow = db.prepare(`
      SELECT COALESCE(SUM(i.amount_paid * (p.commission_pct / 100.0) * 1.15), 0) AS comm
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.billing_period = ?
    `).get(user.id, currentPeriod);
    const monthlySeries = db.prepare(`
      SELECT
        i.billing_period AS period,
        ROUND(SUM(i.total_amount), 2) AS billed,
        ROUND(SUM(i.amount_paid), 2) AS collected,
        ROUND(SUM(i.amount_paid * (1.0 - (p.commission_pct / 100.0) * 1.15)), 2) AS disbursed
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
      GROUP BY i.billing_period
      ORDER BY i.billing_period ASC
      LIMIT 6
    `).all(user.id);
    const portfolioMix = db.prepare(`
      SELECT un.unit_type, COUNT(*) AS count, SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied
      FROM units un
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ?
      GROUP BY un.unit_type
      ORDER BY count DESC
    `).all(user.id);
    const urgentActions = [];
    const overdueInvoices = db.prepare(`
      SELECT i.invoice_number, i.billing_period, (i.total_amount - i.amount_paid) AS balance, u.name AS tenant_name, un.unit_number, p.name AS property_name
      FROM invoices i
      JOIN users u ON u.id = i.tenant_id
      JOIN leases l ON l.id = i.lease_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND i.status = 'Overdue' AND (i.total_amount - i.amount_paid) > 0
      ORDER BY i.due_date ASC
      LIMIT 4
    `).all(user.id);
    for (const inv of overdueInvoices) {
      urgentActions.push({
        id: `inv-${inv.invoice_number}`,
        severity: "critical",
        category: "Arrears",
        title: `${inv.tenant_name} (${inv.unit_number}, ${inv.property_name})`,
        subtitle: `R ${Number(inv.balance).toLocaleString("en-ZA", { minimumFractionDigits: 2 })} overdue on ${inv.invoice_number}`,
        targetView: "financials"
      });
    }
    const expiringLeases = db.prepare(`
      SELECT l.lease_code, l.end_date, l.status, u.name AS tenant_name, un.unit_number, p.name AS property_name
      FROM leases l
      JOIN users u ON u.id = l.tenant_id
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND l.status IN ('Expiring Soon', 'Renewal Offered')
      ORDER BY l.end_date ASC
    `).all(user.id);
    for (const ls of expiringLeases) {
      urgentActions.push({
        id: `lease-${ls.lease_code}`,
        severity: "warning",
        category: "CPA Lease Window",
        title: `${ls.unit_number} ${ls.property_name} \u2014 ${ls.tenant_name}`,
        subtitle: `${ls.status} \u2022 Ends ${ls.end_date}`,
        targetView: "leases"
      });
    }
    const pendingTickets = db.prepare(`
      SELECT mt.ticket_code, mt.title, mt.status, mt.priority, un.unit_number, p.name AS property_name
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND mt.status IN ('Reported', 'Pending Landlord Approval')
      ORDER BY mt.created_at DESC
    `).all(user.id);
    for (const tk of pendingTickets) {
      urgentActions.push({
        id: `mnt-${tk.ticket_code}`,
        severity: tk.priority === "Emergency" || tk.priority === "High" ? "warning" : "info",
        category: "Maintenance",
        title: `${tk.ticket_code}: ${tk.title}`,
        subtitle: `${tk.unit_number}, ${tk.property_name} \u2022 ${tk.status}`,
        targetView: "maintenance"
      });
    }
    const activeApps = db.prepare(`
      SELECT a.id, a.applicant_name, a.stage, un.unit_number, p.name AS property_name
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.assigned_agent_id = ? AND a.stage IN ('FICA & Credit Vetting', 'Landlord Review', 'Approved')
    `).all(user.id);
    for (const ap of activeApps) {
      urgentActions.push({
        id: `app-${ap.id}`,
        severity: "info",
        category: "Application",
        title: `${ap.applicant_name} \u2014 ${ap.unit_number} ${ap.property_name}`,
        subtitle: `Pipeline Stage: ${ap.stage}`,
        targetView: "applications"
      });
    }
    res.json({
      role: "agent",
      agentPortfolio: {
        agentName: user.name,
        branch: user.branch || "Cape Town",
        entityName: user.entity_name || "PropPulse SA",
        properties: assignedProps
      },
      kpis: {
        totalProperties,
        totalUnits: unitStats.total || 0,
        occupiedUnits: unitStats.occupied || 0,
        vacantUnits: (unitStats.vacant || 0) + (unitStats.under_application || 0) + (unitStats.maintenance || 0),
        occupancyRate: unitStats.total ? Math.round((unitStats.occupied || 0) / unitStats.total * 100) : 0,
        monthlyRentBilled: mtdRow.billed,
        monthlyRentCollected: mtdRow.collected,
        collectionRate: mtdRow.billed > 0 ? Math.round(mtdRow.collected / mtdRow.billed * 100) : 0,
        totalArrears: arrearsRow.total_arrears,
        overdueAccounts: arrearsRow.overdue_accounts,
        trustDepositsPrincipal: trustRow.principal,
        trustDepositsInterest: trustRow.interest,
        commissionMtd: Math.round(commRow.comm * 100) / 100
      },
      monthlySeries,
      portfolioMix,
      urgentActions
    });
    return;
  }
  if (user.role === "landlord") {
    const unitStats = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN u.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied
      FROM units u
      JOIN properties p ON p.id = u.property_id
      WHERE p.landlord_id = ?
    `).get(user.id);
    const latestStmt = db.prepare(`
      SELECT * FROM landlord_statements
      WHERE landlord_id = ?
      ORDER BY billing_period DESC
      LIMIT 1
    `).get(user.id);
    const trustRow = db.prepare(`
      SELECT COALESCE(SUM(deposit_principal + deposit_interest_accrued), 0) AS total_trust
      FROM leases WHERE landlord_id = ? AND status != 'Ended'
    `).get(user.id);
    const pendingQuotes = db.prepare(`
      SELECT mt.*, un.unit_number, p.name AS property_name, c.company_name AS contractor_name
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      LEFT JOIN contractors c ON c.id = mt.contractor_id
      WHERE p.landlord_id = ? AND mt.landlord_approval_status = 'Pending'
    `).all();
    const reviewApplicants = db.prepare(`
      SELECT a.*, un.unit_number, un.market_rent, p.name AS property_name
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.landlord_id = ? AND a.stage = 'Landlord Review'
    `).all();
    const statementHistory = db.prepare(`
      SELECT billing_period AS period, gross_collected AS gross, net_payout AS net,
             (management_fee_excl_vat + vat_on_fee) AS fees, maintenance_deductions AS maintenance, status
      FROM landlord_statements
      WHERE landlord_id = ?
      ORDER BY billing_period ASC
      LIMIT 6
    `).all(user.id);
    const unitsOverview = db.prepare(`
      SELECT u.id, u.unit_number, u.unit_type, u.market_rent, u.status, p.name AS property_name,
             l.monthly_rent, l.end_date, l.status AS lease_status, t.name AS tenant_name
      FROM units u
      JOIN properties p ON p.id = u.property_id
      LEFT JOIN leases l ON l.unit_id = u.id AND l.status != 'Ended'
      LEFT JOIN users t ON t.id = l.tenant_id
      WHERE p.landlord_id = ?
      ORDER BY p.name, u.unit_number
    `).all(user.id);
    res.json({
      role: "landlord",
      kpis: {
        totalUnits: unitStats.total || 0,
        occupiedUnits: unitStats.occupied || 0,
        occupancyRate: unitStats.total ? Math.round((unitStats.occupied || 0) / unitStats.total * 100) : 0,
        grossCollectedMtd: Number(latestStmt?.gross_collected || 0),
        netPayoutMtd: Number(latestStmt?.net_payout || 0),
        latestPeriod: String(latestStmt?.billing_period || "2026-12"),
        latestStatus: String(latestStmt?.status || "Pending Payout"),
        trustDepositsHeld: trustRow.total_trust,
        pendingApprovals: pendingQuotes.length + reviewApplicants.length
      },
      pendingQuotes,
      reviewApplicants,
      statementHistory,
      unitsOverview
    });
    return;
  }
  const activeLease = db.prepare(`
    SELECT l.*, un.unit_number, un.unit_type, un.bedrooms, un.bathrooms, un.size_sqm,
           p.id AS property_id, p.name AS property_name, p.street_address, p.suburb, p.city,
           p.access_notes, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.tenant_id = ? AND l.status != 'Ended'
    ORDER BY l.id DESC
    LIMIT 1
  `).get(user.id);
  const balanceRow = db.prepare(`
    SELECT
      COALESCE(SUM(total_amount - amount_paid), 0) AS balance_due,
      MIN(CASE WHEN (total_amount - amount_paid) > 0 THEN due_date END) AS next_due_date
    FROM invoices WHERE tenant_id = ?
  `).get(user.id);
  const openTickets = db.prepare(`
    SELECT mt.*, c.company_name AS contractor_name
    FROM maintenance_tickets mt
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    WHERE mt.tenant_id = ? AND mt.status != 'Completed'
    ORDER BY mt.created_at DESC
  `).all(user.id);
  const pendingInspections = db.prepare(`
    SELECT i.*
    FROM inspections i
    JOIN leases l ON l.id = i.lease_id
    WHERE l.tenant_id = ? AND i.status = 'Awaiting Tenant Sign-Off' AND i.tenant_signed = 0
  `).all(user.id);
  const announcements = db.prepare(`
    SELECT a.*, p.name AS property_name
    FROM announcements a
    LEFT JOIN properties p ON p.id = a.property_id
    WHERE a.audience IN ('All', 'Tenants')
      AND (a.property_id IS NULL OR a.property_id = ?)
    ORDER BY a.created_at DESC
    LIMIT 5
  `).all(activeLease ? Number(activeLease.property_id) : -1);
  const agent = db.prepare("SELECT name, email, phone, entity_name FROM users WHERE role = 'agent' LIMIT 1").get();
  res.json({
    role: "tenant",
    activeLease: activeLease || null,
    balanceDue: balanceRow.balance_due,
    nextDueDate: balanceRow.next_due_date,
    openTickets,
    pendingInspections,
    announcements,
    agent
  });
});

// server/routes/properties.ts
import { Router as Router3 } from "express";
var propertiesRouter = Router3();
propertiesRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let properties = [];
  if (user.role === "agency") {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      WHERE p.agency_id = ?
      ORDER BY p.name ASC
    `).all(user.agency_id || 1);
  } else if (user.role === "agent") {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      WHERE p.assigned_agent_id = ?
      ORDER BY p.name ASC
    `).all(user.id);
  } else if (user.role === "landlord") {
    properties = db.prepare(`
      SELECT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity, u.email AS landlord_email, u.phone AS landlord_phone
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      WHERE p.landlord_id = ?
      ORDER BY p.name ASC
    `).all(user.id);
  } else {
    properties = db.prepare(`
      SELECT DISTINCT p.*, u.name AS landlord_name, u.entity_name AS landlord_entity
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      JOIN units un ON un.property_id = p.id
      JOIN leases l ON l.unit_id = un.id
      WHERE l.tenant_id = ?
    `).all(user.id);
  }
  const unitsStmt = db.prepare(`
    SELECT un.*,
      l.id AS active_lease_id, l.lease_code, l.monthly_rent AS lease_rent, l.end_date AS lease_end_date,
      l.status AS lease_status, t.name AS tenant_name, t.email AS tenant_email
    FROM units un
    LEFT JOIN leases l ON l.unit_id = un.id AND l.status != 'Ended'
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY un.unit_number ASC
  `);
  const cocStmt = db.prepare(`
    SELECT c.*, un.unit_number
    FROM compliance_certificates c
    LEFT JOIN units un ON un.id = c.unit_id
    WHERE c.property_id = ?
    ORDER BY c.expiry_date ASC
  `);
  const enriched = properties.map((prop) => ({
    ...prop,
    units: unitsStmt.all(Number(prop.id)),
    compliance: cocStmt.all(Number(prop.id))
  }));
  res.json({ properties: enriched });
});
propertiesRouter.get("/:id/360", requireRole("agent"), (req, res) => {
  const propId = Number(req.params.id);
  const user = req.currentUser;
  const db = getDb();
  const property = db.prepare(`
    SELECT p.*,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity, ld.email AS landlord_email,
           ld.phone AS landlord_phone, ld.bank_name AS landlord_bank, ld.bank_account_masked AS landlord_account,
           ld.maintenance_auto_approve_limit AS landlord_auto_approve_limit,
           ag.name AS assigned_agent_name, ag.branch AS assigned_agent_branch, ag.email AS assigned_agent_email
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users ag ON ag.id = p.assigned_agent_id
    WHERE p.id = ?
  `).get(propId);
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }
  if (user.role === "agent" && Number(property.assigned_agent_id) !== user.id) {
    res.status(403).json({ error: "You do not manage this property" });
    return;
  }
  const units = db.prepare(`
    SELECT un.*,
           l.id AS active_lease_id, l.lease_code, l.monthly_rent AS lease_rent,
           l.start_date AS lease_start_date, l.end_date AS lease_end_date, l.status AS lease_status,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
    FROM units un
    LEFT JOIN leases l ON l.unit_id = un.id AND l.status != 'Ended'
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY un.unit_number ASC
  `).all(propId);
  const leases = db.prepare(`
    SELECT l.*, un.unit_number, un.unit_type,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY CASE WHEN l.status != 'Ended' THEN 1 ELSE 2 END, l.end_date ASC
  `).all(propId);
  const invoices = db.prepare(`
    SELECT i.*, l.lease_code, un.unit_number, t.name AS tenant_name
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN users t ON t.id = i.tenant_id
    WHERE un.property_id = ?
    ORDER BY i.billing_period DESC, i.id DESC
    LIMIT 25
  `).all(propId);
  const maintenance = db.prepare(`
    SELECT mt.*, un.unit_number, t.name AS tenant_name,
           c.company_name AS contractor_name, c.trade AS contractor_trade
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    LEFT JOIN users t ON t.id = mt.tenant_id
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    WHERE un.property_id = ?
    ORDER BY CASE WHEN mt.status != 'Completed' THEN 1 ELSE 2 END, mt.created_at DESC
  `).all(propId);
  const inspections = db.prepare(`
    SELECT i.*, un.unit_number, l.lease_code, t.name AS tenant_name
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    LEFT JOIN leases l ON l.id = i.lease_id
    LEFT JOIN users t ON t.id = l.tenant_id
    WHERE un.property_id = ?
    ORDER BY i.scheduled_date DESC, i.id DESC
  `).all(propId);
  const applications = db.prepare(`
    SELECT a.*, un.unit_number, un.market_rent
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    WHERE un.property_id = ?
    ORDER BY a.created_at DESC
  `).all(propId);
  const viewings = db.prepare(`
    SELECT pv.*, un.unit_number,
           COALESCE(ld.full_name, pv.prospect_name) AS prospect_name,
           COALESCE(ld.phone, pv.prospect_phone) AS prospect_phone
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE pv.property_id = ?
    ORDER BY pv.viewing_date DESC
    LIMIT 20
  `).all(propId);
  const shareLinks = db.prepare(`
    SELECT sl.*, un.unit_number
    FROM property_share_links sl
    LEFT JOIN units un ON un.id = sl.unit_id
    WHERE sl.property_id = ?
    ORDER BY sl.created_at DESC
  `).all(propId);
  const workLogs = db.prepare(`
    SELECT w.*, un.unit_number
    FROM agent_work_logs w
    LEFT JOIN units un ON un.id = w.unit_id
    WHERE w.property_id = ?
    ORDER BY w.work_date DESC, w.id DESC
  `).all(propId);
  const documents = db.prepare(`
    SELECT d.*, l.lease_code
    FROM documents d
    LEFT JOIN leases l ON l.id = d.lease_id
    WHERE d.property_id = ?
    ORDER BY d.uploaded_at DESC
  `).all(propId);
  const totalUnits = units.length;
  const occupiedUnits = units.filter((u) => u.status === "Occupied").length;
  const vacantUnits = totalUnits - occupiedUnits;
  const activeLeases = leases.filter((l) => l.status !== "Ended");
  const monthlyRentRoll = Math.round(activeLeases.reduce((s, l) => s + Number(l.monthly_rent || 0), 0) * 100) / 100;
  const potentialMarketRent = Math.round(units.reduce((s, u) => s + Number(u.market_rent || 0), 0) * 100) / 100;
  const decInvoices = invoices.filter((i) => String(i.billing_period) === "2026-12");
  const decBilled = Math.round(decInvoices.reduce((s, i) => s + Number(i.total_amount || 0), 0) * 100) / 100;
  const decCollected = Math.round(decInvoices.reduce((s, i) => s + Number(i.amount_paid || 0), 0) * 100) / 100;
  const totalArrears = Math.round(
    invoices.filter((i) => (i.status === "Overdue" || i.status === "Partially Paid") && Number(i.total_amount) - Number(i.amount_paid) > 0).reduce((s, i) => s + (Number(i.total_amount || 0) - Number(i.amount_paid || 0)), 0) * 100
  ) / 100;
  const trustDepositsPrincipal = Math.round(activeLeases.reduce((s, l) => s + Number(l.deposit_principal || 0), 0) * 100) / 100;
  const trustDepositsInterest = Math.round(activeLeases.reduce((s, l) => s + Number(l.deposit_interest_accrued || 0), 0) * 100) / 100;
  const monthlyCommission = Math.round(monthlyRentRoll * (Number(property.commission_pct || 8) / 100) * 100) / 100;
  res.json({
    property,
    kpis: {
      totalUnits,
      occupiedUnits,
      vacantUnits,
      occupancyRate: totalUnits > 0 ? Math.round(occupiedUnits / totalUnits * 100) : 0,
      monthlyRentRoll,
      potentialMarketRent,
      decBilled,
      decCollected,
      collectionRate: decBilled > 0 ? Math.round(decCollected / decBilled * 100) : 0,
      totalArrears,
      trustDepositsPrincipal,
      trustDepositsInterest,
      monthlyCommission,
      openTicketsCount: maintenance.filter((m) => m.status !== "Completed").length,
      activeAppsCount: applications.filter((a) => a.stage !== "Onboarded" && a.stage !== "Declined").length,
      upcomingViewingsCount: viewings.filter((v) => v.status === "Scheduled").length,
      workLogsCount: workLogs.length
    },
    units,
    leases,
    invoices,
    maintenance,
    inspections,
    pipeline: {
      applications,
      viewings,
      shareLinks
    },
    workLogs,
    documents
  });
});
propertiesRouter.post("/", requireRole("agent"), (req, res) => {
  const {
    landlord_id,
    name,
    category,
    street_address,
    suburb,
    city,
    province,
    postal_code,
    municipal_account_ref,
    body_corporate_name,
    monthly_levy_estimate,
    commission_pct,
    access_notes
  } = req.body;
  if (!landlord_id || !name || !street_address || !suburb || !city || !province) {
    res.status(400).json({ error: "Missing required property fields" });
    return;
  }
  const db = getDb();
  const agencyId = req.currentUser.agency_id || 1;
  const assignedAgentId = req.currentUser.role === "agent" ? req.currentUser.id : req.body.assigned_agent_id ? Number(req.body.assigned_agent_id) : null;
  const result = db.prepare(`
    INSERT INTO properties (
      landlord_id, assigned_agent_id, agency_id, name, category, street_address, suburb, city, province,
      postal_code, municipal_account_ref, body_corporate_name, monthly_levy_estimate,
      commission_pct, access_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(landlord_id),
    assignedAgentId,
    agencyId,
    String(name),
    String(category || "Residential"),
    String(street_address),
    String(suburb),
    String(city),
    String(province),
    String(postal_code || ""),
    String(municipal_account_ref || ""),
    String(body_corporate_name || ""),
    Number(monthly_levy_estimate || 0),
    Number(commission_pct || 8),
    String(access_notes || "")
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
propertiesRouter.put("/:id", requireRole("agent"), (req, res) => {
  const propId = Number(req.params.id);
  const {
    name,
    category,
    street_address,
    suburb,
    city,
    province,
    municipal_account_ref,
    body_corporate_name,
    monthly_levy_estimate,
    commission_pct,
    access_notes
  } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE properties
    SET name = COALESCE(?, name),
        category = COALESCE(?, category),
        street_address = COALESCE(?, street_address),
        suburb = COALESCE(?, suburb),
        city = COALESCE(?, city),
        province = COALESCE(?, province),
        municipal_account_ref = COALESCE(?, municipal_account_ref),
        body_corporate_name = COALESCE(?, body_corporate_name),
        monthly_levy_estimate = COALESCE(?, monthly_levy_estimate),
        commission_pct = COALESCE(?, commission_pct),
        access_notes = COALESCE(?, access_notes)
    WHERE id = ?
  `).run(
    name !== void 0 ? String(name) : null,
    category !== void 0 ? String(category) : null,
    street_address !== void 0 ? String(street_address) : null,
    suburb !== void 0 ? String(suburb) : null,
    city !== void 0 ? String(city) : null,
    province !== void 0 ? String(province) : null,
    municipal_account_ref !== void 0 ? String(municipal_account_ref) : null,
    body_corporate_name !== void 0 ? String(body_corporate_name) : null,
    monthly_levy_estimate !== void 0 ? Number(monthly_levy_estimate) : null,
    commission_pct !== void 0 ? Number(commission_pct) : null,
    access_notes !== void 0 ? String(access_notes) : null,
    propId
  );
  res.json({ ok: true });
});
propertiesRouter.post("/:id/units", requireRole("agent"), (req, res) => {
  const propertyId = Number(req.params.id);
  const {
    unit_number,
    unit_type,
    bedrooms,
    bathrooms,
    parking_bays,
    size_sqm,
    market_rent,
    deposit_required,
    status,
    electricity_type,
    water_type,
    listing_headline
  } = req.body;
  if (!unit_number || !market_rent) {
    res.status(400).json({ error: "Unit number and market rent are required" });
    return;
  }
  const rentNum = Number(market_rent);
  const depNum = deposit_required ? Number(deposit_required) : rentNum * 2;
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO units (
      property_id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
      market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    propertyId,
    String(unit_number),
    String(unit_type || "Apartment"),
    Number(bedrooms || 1),
    Number(bathrooms || 1),
    Number(parking_bays || 1),
    Number(size_sqm || 65),
    rentNum,
    depNum,
    String(status || "Vacant"),
    String(electricity_type || "Prepaid Meter"),
    String(water_type || "Municipal Billed"),
    String(listing_headline || "")
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
propertiesRouter.put("/units/:unitId", requireRole("agent"), (req, res) => {
  const unitId = Number(req.params.unitId);
  const { status, market_rent, deposit_required, listing_headline } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE units
    SET status = COALESCE(?, status),
        market_rent = COALESCE(?, market_rent),
        deposit_required = COALESCE(?, deposit_required),
        listing_headline = COALESCE(?, listing_headline)
    WHERE id = ?
  `).run(
    status !== void 0 ? String(status) : null,
    market_rent !== void 0 ? Number(market_rent) : null,
    deposit_required !== void 0 ? Number(deposit_required) : null,
    listing_headline !== void 0 ? String(listing_headline) : null,
    unitId
  );
  res.json({ ok: true });
});
propertiesRouter.post("/compliance", requireRole("agent"), (req, res) => {
  const {
    property_id,
    unit_id,
    cert_type,
    certificate_number,
    issued_by,
    issue_date,
    expiry_date,
    status,
    notes
  } = req.body;
  if (!property_id || !cert_type || !certificate_number || !issue_date || !expiry_date) {
    res.status(400).json({ error: "Missing required compliance certificate fields" });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO compliance_certificates (
      property_id, unit_id, cert_type, certificate_number, issued_by, issue_date, expiry_date, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(property_id),
    unit_id ? Number(unit_id) : null,
    String(cert_type),
    String(certificate_number),
    String(issued_by || "Certified SA Inspector"),
    String(issue_date),
    String(expiry_date),
    String(status || "Valid"),
    String(notes || "")
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
propertiesRouter.put("/compliance/:id", requireRole("agent"), (req, res) => {
  const id = Number(req.params.id);
  const { certificate_number, issued_by, issue_date, expiry_date, status, notes } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE compliance_certificates
    SET certificate_number = COALESCE(?, certificate_number),
        issued_by = COALESCE(?, issued_by),
        issue_date = COALESCE(?, issue_date),
        expiry_date = COALESCE(?, expiry_date),
        status = COALESCE(?, status),
        notes = COALESCE(?, notes)
    WHERE id = ?
  `).run(
    certificate_number !== void 0 ? String(certificate_number) : null,
    issued_by !== void 0 ? String(issued_by) : null,
    issue_date !== void 0 ? String(issue_date) : null,
    expiry_date !== void 0 ? String(expiry_date) : null,
    status !== void 0 ? String(status) : null,
    notes !== void 0 ? String(notes) : null,
    id
  );
  res.json({ ok: true });
});

// server/routes/applications.ts
import { Router as Router4 } from "express";
var applicationsRouter = Router4();
applicationsRouter.get("/", requireRole("agent", "landlord"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const whereClause = user.role === "landlord" ? "WHERE p.landlord_id = ?" : user.role === "agent" ? "WHERE p.assigned_agent_id = ?" : "WHERE p.agency_id = ?";
  const sql = `
    SELECT a.*,
           un.unit_number, un.unit_type, un.market_rent, un.deposit_required,
           p.id AS property_id, p.name AS property_name, p.suburb, p.city,
           ld.name AS landlord_name,
           pv.status AS viewing_status,
           pv.interest_level AS viewing_interest_level,
           pv.feedback AS viewing_feedback,
           pv.agent_name AS viewing_agent_name,
           pv.viewing_date AS linked_viewing_date
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN property_viewings pv ON pv.id = a.viewing_id
    ${whereClause}
    ORDER BY a.created_at DESC
  `;
  const rows = user.role === "landlord" || user.role === "agent" ? db.prepare(sql).all(user.id) : db.prepare(sql).all(user.agency_id || 1);
  res.json({ applications: rows });
});
applicationsRouter.post("/", requireRole("agent"), (req, res) => {
  const {
    unit_id,
    lead_id,
    viewing_id,
    create_calendar_viewing,
    applicant_name,
    applicant_email,
    applicant_phone,
    id_number,
    employer_name,
    net_monthly_income,
    credit_score,
    fica_complete,
    viewing_date,
    desired_move_in,
    proposed_lease_months,
    stage,
    agent_notes
  } = req.body;
  if (!unit_id || !applicant_name || !applicant_email) {
    res.status(400).json({ error: "Unit, applicant name, and email are required" });
    return;
  }
  const db = getDb();
  let resolvedViewingId = viewing_id ? Number(viewing_id) : null;
  let resolvedLeadId = lead_id ? Number(lead_id) : null;
  let resolvedViewingDate = String(viewing_date || "");
  if (resolvedViewingId) {
    const pv = db.prepare("SELECT id, lead_id, viewing_date FROM property_viewings WHERE id = ?").get(resolvedViewingId);
    if (pv) {
      if (!resolvedLeadId && pv.lead_id) resolvedLeadId = pv.lead_id;
      if (!resolvedViewingDate) resolvedViewingDate = pv.viewing_date;
    } else {
      resolvedViewingId = null;
    }
  }
  const result = db.prepare(`
    INSERT INTO applications (
      unit_id, lead_id, viewing_id, applicant_name, applicant_email, applicant_phone, id_number,
      employer_name, net_monthly_income, credit_score, fica_complete,
      viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(unit_id),
    resolvedLeadId,
    resolvedViewingId,
    String(applicant_name),
    String(applicant_email),
    String(applicant_phone || ""),
    String(id_number || ""),
    String(employer_name || ""),
    Number(net_monthly_income || 0),
    Number(credit_score || 660),
    fica_complete ? 1 : 0,
    resolvedViewingDate,
    String(desired_move_in || "2027-01-01"),
    Number(proposed_lease_months || 12),
    String(stage || "New Inquiry"),
    String(agent_notes || "")
  );
  const appId = Number(result.lastInsertRowid);
  if (resolvedViewingId) {
    db.prepare("UPDATE property_viewings SET application_id = ? WHERE id = ?").run(appId, resolvedViewingId);
    if (resolvedLeadId) {
      db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(resolvedLeadId);
    }
  } else if (resolvedViewingDate && create_calendar_viewing !== false) {
    const unitRow = db.prepare("SELECT property_id FROM units WHERE id = ?").get(Number(unit_id));
    if (unitRow) {
      const pvRes = db.prepare(`
        INSERT INTO property_viewings (
          lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
          property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, application_id
        ) VALUES (?, ?, ?, ?, 'Application Pipeline', ?, ?, ?, ?, 'Scheduled', 'Warm', ?, ?)
      `).run(
        resolvedLeadId,
        String(applicant_name),
        String(applicant_phone || ""),
        String(applicant_email),
        unitRow.property_id,
        Number(unit_id),
        req.currentUser.name,
        resolvedViewingDate,
        String(agent_notes || "Scheduled via Rental Application."),
        appId
      );
      resolvedViewingId = Number(pvRes.lastInsertRowid);
      db.prepare("UPDATE applications SET viewing_id = ? WHERE id = ?").run(resolvedViewingId, appId);
    }
  }
  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(Number(unit_id));
  res.status(201).json({ id: appId, viewingId: resolvedViewingId });
});
applicationsRouter.post("/:id/schedule-viewing", requireRole("agent"), (req, res) => {
  const appId = Number(req.params.id);
  const { viewing_date, feedback, follow_up_action } = req.body;
  if (!viewing_date || !viewing_date.trim()) {
    res.status(400).json({ error: "Viewing date & time is required" });
    return;
  }
  const db = getDb();
  const appRow = db.prepare(`
    SELECT a.*, un.property_id
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    WHERE a.id = ?
  `).get(appId);
  if (!appRow) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  const pvRes = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level,
      feedback, follow_up_action, application_id
    ) VALUES (?, ?, ?, ?, 'Application Pipeline', ?, ?, ?, ?, 'Scheduled', 'Warm', ?, ?, ?)
  `).run(
    appRow.lead_id ? Number(appRow.lead_id) : null,
    String(appRow.applicant_name),
    String(appRow.applicant_phone || ""),
    String(appRow.applicant_email || ""),
    Number(appRow.property_id),
    Number(appRow.unit_id),
    req.currentUser.name,
    viewing_date.trim(),
    String(feedback || "Viewing scheduled from Applications pipeline."),
    String(follow_up_action || "Complete viewing & progress FICA/TPN screening"),
    appId
  );
  const viewingId = Number(pvRes.lastInsertRowid);
  const nextStage = appRow.stage === "New Inquiry" ? "Viewing Scheduled" : String(appRow.stage);
  db.prepare(`
    UPDATE applications
    SET viewing_id = ?,
        viewing_date = ?,
        stage = ?
    WHERE id = ?
  `).run(viewingId, viewing_date.trim(), nextStage, appId);
  res.status(201).json({ ok: true, viewingId, stage: nextStage });
});
applicationsRouter.put("/:id", requireRole("agent", "landlord"), (req, res) => {
  const id = Number(req.params.id);
  const user = req.currentUser;
  const {
    stage,
    credit_score,
    fica_complete,
    viewing_date,
    agent_notes,
    landlord_recommendation
  } = req.body;
  const db = getDb();
  if (user.role === "landlord") {
    const rec = String(landlord_recommendation || "Approved by Landlord");
    const nextStage = stage === "Approved" || stage === "Declined" ? String(stage) : null;
    db.prepare(`
      UPDATE applications
      SET landlord_recommendation = ?,
          stage = COALESCE(?, stage)
      WHERE id = ?
    `).run(rec, nextStage, id);
    res.json({ ok: true });
    return;
  }
  db.prepare(`
    UPDATE applications
    SET stage = COALESCE(?, stage),
        credit_score = COALESCE(?, credit_score),
        fica_complete = COALESCE(?, fica_complete),
        viewing_date = COALESCE(?, viewing_date),
        agent_notes = COALESCE(?, agent_notes),
        landlord_recommendation = COALESCE(?, landlord_recommendation)
    WHERE id = ?
  `).run(
    stage !== void 0 ? String(stage) : null,
    credit_score !== void 0 ? Number(credit_score) : null,
    fica_complete !== void 0 ? fica_complete ? 1 : 0 : null,
    viewing_date !== void 0 ? String(viewing_date) : null,
    agent_notes !== void 0 ? String(agent_notes) : null,
    landlord_recommendation !== void 0 ? String(landlord_recommendation) : null,
    id
  );
  res.json({ ok: true });
});
applicationsRouter.post("/:id/onboard", requireRole("agent"), (req, res) => {
  const appId = Number(req.params.id);
  const db = getDb();
  const appRow = db.prepare(`
    SELECT a.*, un.property_id, un.market_rent, un.deposit_required, un.unit_number, p.landlord_id, p.name AS property_name
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE a.id = ?
  `).get(appId);
  if (!appRow) {
    res.status(404).json({ error: "Application not found" });
    return;
  }
  const existingUser = db.prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)").get(String(appRow.applicant_email));
  let tenantId;
  if (existingUser) {
    tenantId = existingUser.id;
  } else {
    const parts = String(appRow.applicant_name).trim().split(/\s+/);
    const initials = parts.map((p) => p[0] || "").join("").slice(0, 2).toUpperCase() || "TN";
    const created = db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        employer_or_business, monthly_net_income
      ) VALUES ('tenant', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?)
    `).run(
      String(appRow.applicant_name),
      String(appRow.applicant_email),
      String(appRow.applicant_phone || ""),
      String(appRow.id_number || ""),
      initials,
      String(appRow.employer_name || ""),
      Number(appRow.net_monthly_income || 0)
    );
    tenantId = Number(created.lastInsertRowid);
  }
  const startDate = String(appRow.desired_move_in || "2027-01-01");
  const months = Number(appRow.proposed_lease_months || 12);
  const startDt = /* @__PURE__ */ new Date(`${startDate}T00:00:00Z`);
  startDt.setUTCMonth(startDt.getUTCMonth() + months);
  startDt.setUTCDate(startDt.getUTCDate() - 1);
  const endDate = startDt.toISOString().slice(0, 10);
  const leaseCode = `LSE-${startDate.slice(0, 4)}-${appId}${Math.floor(10 + Math.random() * 89)}`;
  const trustRef = `PP-TR-${appId}-${String(appRow.unit_number).replace(/\s+/g, "")}`;
  const monthlyRent = Number(appRow.market_rent);
  const deposit = Number(appRow.deposit_required);
  const leaseRes = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, special_conditions
    ) VALUES (?, ?, ?, ?, 'Fixed Term (CPA)', ?, ?, ?, 8.0, 1, ?, 6.25, 0, ?, 'Active', 'Onboarded via PropPulse Application Pipeline.')
  `).run(
    leaseCode,
    Number(appRow.unit_id),
    tenantId,
    Number(appRow.landlord_id),
    startDate,
    endDate,
    monthlyRent,
    deposit,
    trustRef
  );
  const leaseId = Number(leaseRes.lastInsertRowid);
  const billingPeriod = startDate.slice(0, 7);
  const invNum = `INV-${billingPeriod.replace("-", "")}-NEW${leaseId}`;
  db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Security Deposit (Trust Account)', ?, 0, 'Unpaid', 'None')
  `).run(
    invNum,
    leaseId,
    tenantId,
    billingPeriod,
    startDate,
    startDate,
    monthlyRent,
    deposit,
    monthlyRent + deposit
  );
  const inspRes = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, 'Ingoing', ?, 'Scheduled', 'Auto-scheduled joint ingoing inspection per SA Rental Housing Act.')
  `).run(Number(appRow.unit_id), leaseId, startDate);
  const inspId = Number(inspRes.lastInsertRowid);
  const defaultRooms = [
    "Entrance & Security",
    "Lounge & Dining Area",
    "Kitchen & Appliances",
    "Main Bedroom & BICs",
    "Bathrooms & Geyser",
    "Exterior / Balcony / Parking"
  ];
  const insertRoom = db.prepare(`
    INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes)
    VALUES (?, ?, 'Good', 'Pending ingoing walkthrough.')
  `);
  for (const room of defaultRooms) {
    insertRoom.run(inspId, room);
  }
  db.prepare("UPDATE units SET status = 'Occupied' WHERE id = ?").run(Number(appRow.unit_id));
  db.prepare("UPDATE applications SET stage = 'Onboarded' WHERE id = ?").run(appId);
  res.status(201).json({
    ok: true,
    tenantId,
    leaseId,
    leaseCode,
    inspectionId: inspId
  });
});

// server/routes/leases.ts
import { Router as Router5 } from "express";
var leasesRouter = Router5();
function currentInterestPeriod() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
}
function applyDepositArrearsToInvoices(db, leaseId, landlordId, tenantId, amount, reference, recordedBy) {
  let remainingToApply = Math.round(Math.max(0, amount) * 100) / 100;
  if (remainingToApply <= 0) return 0;
  const invoices = db.prepare(`
    SELECT * FROM invoices
    WHERE lease_id = ? AND (total_amount - amount_paid) > 0.01
    ORDER BY due_date ASC, id ASC
  `).all(leaseId);
  const payDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let applied = 0;
  for (const inv of invoices) {
    if (remainingToApply <= 9e-3) break;
    const outstanding = Math.round((Number(inv.total_amount) - Number(inv.amount_paid)) * 100) / 100;
    const payAmount = Math.min(outstanding, remainingToApply);
    if (payAmount <= 0) continue;
    const newPaid = Math.round((Number(inv.amount_paid) + payAmount) * 100) / 100;
    const newStatus = newPaid >= Number(inv.total_amount) - 0.01 ? "Paid" : "Partially Paid";
    db.prepare(`
      INSERT INTO payments (invoice_id, tenant_id, amount, payment_date, method, reference, recorded_by)
      VALUES (?, ?, ?, ?, 'Deposit Settlement', ?, ?)
    `).run(Number(inv.id), tenantId, payAmount, payDate, reference, recordedBy);
    db.prepare(`
      UPDATE invoices
      SET amount_paid = ?, status = ?, arrears_stage = CASE WHEN ? = 'Paid' THEN 'None' ELSE arrears_stage END
      WHERE id = ?
    `).run(newPaid, newStatus, newStatus, Number(inv.id));
    const pendingStmt = db.prepare(`
      SELECT * FROM landlord_statements
      WHERE landlord_id = ? AND billing_period = ? AND status = 'Pending Payout'
    `).get(landlordId, String(inv.billing_period));
    if (pendingStmt) {
      const landlord = db.prepare("SELECT commission_pct FROM users WHERE id = ?").get(landlordId);
      const newGross = Math.round((Number(pendingStmt.gross_collected) + payAmount) * 100) / 100;
      const newFee = Math.round(newGross * (landlord.commission_pct / 100) * 100) / 100;
      const newVat = Math.round(newFee * 0.15 * 100) / 100;
      const newNet = Math.round((newGross - newFee - newVat - Number(pendingStmt.maintenance_deductions) - Number(pendingStmt.municipal_levy_deductions)) * 100) / 100;
      db.prepare(`
        UPDATE landlord_statements
        SET gross_collected = ?, management_fee_excl_vat = ?, vat_on_fee = ?, net_payout = ?
        WHERE id = ?
      `).run(newGross, newFee, newVat, newNet, Number(pendingStmt.id));
    }
    remainingToApply = Math.round((remainingToApply - payAmount) * 100) / 100;
    applied = Math.round((applied + payAmount) * 100) / 100;
  }
  return applied;
}
leasesRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let where = "";
  const params = [];
  if (user.role === "agency") {
    where = "WHERE p.agency_id = ?";
    params.push(user.agency_id || 1);
  } else if (user.role === "agent") {
    where = "WHERE p.assigned_agent_id = ?";
    params.push(user.id);
  } else if (user.role === "landlord") {
    where = "WHERE l.landlord_id = ?";
    params.push(user.id);
  } else if (user.role === "tenant") {
    where = "WHERE l.tenant_id = ?";
    params.push(user.id);
  }
  const sql = `
    SELECT l.*,
           un.unit_number, un.unit_type, un.size_sqm,
           p.id AS property_id, p.name AS property_name, p.suburb, p.city,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    ${where}
    ORDER BY l.end_date ASC
  `;
  const leases = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  res.json({ leases });
});
leasesRouter.post("/", requireRole("agent"), (req, res) => {
  const {
    unit_id,
    tenant_id,
    lease_type,
    start_date,
    end_date,
    monthly_rent,
    escalation_pct,
    deposit_principal,
    deposit_interest_rate,
    special_conditions
  } = req.body;
  if (!unit_id || !tenant_id || !start_date || !end_date || !monthly_rent) {
    res.status(400).json({ error: "Unit, tenant, dates, and monthly rent are required" });
    return;
  }
  const db = getDb();
  const unitInfo = db.prepare(`
    SELECT un.id, un.unit_number, p.landlord_id
    FROM units un JOIN properties p ON p.id = un.property_id
    WHERE un.id = ?
  `).get(Number(unit_id));
  if (!unitInfo) {
    res.status(404).json({ error: "Unit not found" });
    return;
  }
  const code = `LSE-${String(start_date).slice(0, 4)}-${Math.floor(100 + Math.random() * 899)}`;
  const trustRef = `PP-TR-${unitInfo.id}-${Math.floor(100 + Math.random() * 899)}`;
  const rent = Number(monthly_rent);
  const deposit = deposit_principal ? Number(deposit_principal) : rent * 2;
  const result = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, special_conditions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, ?, 'Active', ?)
  `).run(
    code,
    unitInfo.id,
    Number(tenant_id),
    unitInfo.landlord_id,
    String(lease_type || "Fixed Term (CPA)"),
    String(start_date),
    String(end_date),
    rent,
    Number(escalation_pct || 8),
    deposit,
    Number(deposit_interest_rate || 6.25),
    trustRef,
    String(special_conditions || "")
  );
  db.prepare("UPDATE units SET status = 'Occupied' WHERE id = ?").run(unitInfo.id);
  res.status(201).json({ id: Number(result.lastInsertRowid), lease_code: code });
});
leasesRouter.post("/:id/renew", requireRole("agent"), (req, res) => {
  const leaseId = Number(req.params.id);
  const { proposed_rent, proposed_end_date, execute_immediately } = req.body;
  const db = getDb();
  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(leaseId);
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  const esc = Number(lease.escalation_pct || 8);
  const nextRent = proposed_rent ? Number(proposed_rent) : Math.round(Number(lease.monthly_rent) * (1 + esc / 100));
  const endDt = /* @__PURE__ */ new Date(`${String(lease.end_date)}T00:00:00Z`);
  endDt.setUTCFullYear(endDt.getUTCFullYear() + 1);
  const nextEnd = proposed_end_date || endDt.toISOString().slice(0, 10);
  if (execute_immediately) {
    db.prepare(`
      UPDATE leases
      SET monthly_rent = ?, end_date = ?, status = 'Active',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(nextRent, nextEnd, leaseId);
  } else {
    db.prepare(`
      UPDATE leases
      SET status = 'Renewal Offered',
          renewal_proposed_rent = ?,
          renewal_proposed_end_date = ?
      WHERE id = ?
    `).run(nextRent, nextEnd, leaseId);
  }
  res.json({ ok: true, nextRent, nextEnd });
});
leasesRouter.post("/:id/respond-renewal", requireRole("tenant", "agent"), (req, res) => {
  const leaseId = Number(req.params.id);
  const { accept } = req.body;
  const db = getDb();
  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(leaseId);
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  if (accept && lease.renewal_proposed_rent && lease.renewal_proposed_end_date) {
    db.prepare(`
      UPDATE leases
      SET monthly_rent = ?, end_date = ?, status = 'Active',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(Number(lease.renewal_proposed_rent), String(lease.renewal_proposed_end_date), leaseId);
  } else {
    db.prepare(`
      UPDATE leases
      SET status = 'Notice Given',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(leaseId);
  }
  res.json({ ok: true });
});
leasesRouter.post("/:id/terminate-notice", requireRole("agent"), (req, res) => {
  const leaseId = Number(req.params.id);
  const db = getDb();
  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(leaseId);
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  db.prepare("UPDATE leases SET status = 'Notice Given' WHERE id = ?").run(leaseId);
  const inspRes = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, 'Outgoing', ?, 'Scheduled', 'Auto-scheduled outgoing inspection following lease termination notice.')
  `).run(Number(lease.unit_id), leaseId, String(lease.end_date));
  const inspId = Number(inspRes.lastInsertRowid);
  const rooms = [
    "Entrance & Security",
    "Lounge & Dining Area",
    "Kitchen & Appliances",
    "Main Bedroom & BICs",
    "Bathrooms & Geyser",
    "Exterior / Balcony / Parking"
  ];
  const stmt = db.prepare("INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes) VALUES (?, ?, 'Good', 'Pending outgoing walkthrough.')");
  for (const r of rooms) stmt.run(inspId, r);
  logAgencyActivity(
    req.currentUser.agency_id || 1,
    req.currentUser,
    "Leases",
    `Notice to Vacate Logged (${String(lease.lease_code)})`,
    `Auto-scheduled Outgoing Inspection for ${String(lease.end_date)}.`
  );
  res.json({ ok: true, outgoingInspectionId: inspId });
});
leasesRouter.post("/accrue-interest", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const period = currentInterestPeriod();
  const activeLeases = user.role === "agent" ? db.prepare(`
          SELECT l.id, l.lease_code, l.deposit_principal, l.deposit_interest_rate, l.deposit_interest_accrued,
                 l.deposit_interest_last_accrued_period
          FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties p ON p.id = un.property_id
          WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
        `).all(user.id) : db.prepare(`
          SELECT l.id, l.lease_code, l.deposit_principal, l.deposit_interest_rate, l.deposit_interest_accrued,
                 l.deposit_interest_last_accrued_period
          FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties p ON p.id = un.property_id
          WHERE p.agency_id = ? AND l.status != 'Ended'
        `).all(user.agency_id || 1);
  let totalAdded = 0;
  let leasesUpdated = 0;
  const upd = db.prepare(`
    UPDATE leases
    SET deposit_interest_accrued = ROUND(deposit_interest_accrued + ?, 2),
        deposit_interest_last_accrued_period = ?
    WHERE id = ? AND deposit_interest_last_accrued_period != ?
  `);
  db.exec("BEGIN");
  try {
    for (const l of activeLeases) {
      if (String(l.deposit_interest_last_accrued_period || "") === period) continue;
      const principal = Number(l.deposit_principal || 0);
      const annualRate = Number(l.deposit_interest_rate || 6.25);
      const monthlyInterest = Math.round(principal * (annualRate / 100) / 12 * 100) / 100;
      const result = upd.run(monthlyInterest, period, Number(l.id), period);
      if (Number(result.changes) > 0) {
        leasesUpdated += 1;
        totalAdded += monthlyInterest;
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  totalAdded = Math.round(totalAdded * 100) / 100;
  if (leasesUpdated > 0) {
    logAgencyActivity(
      user.agency_id || 1,
      user,
      "Trust Accounting",
      `Posted Monthly Trust Interest (${leasesUpdated} Leases)`,
      `Accrued R ${totalAdded.toLocaleString("en-ZA", { minimumFractionDigits: 2 })} across active Section 54 trust deposits for ${period}.`
    );
  }
  res.json({
    ok: true,
    leasesUpdated,
    totalInterestAdded: totalAdded,
    billing_period: period,
    alreadyPosted: leasesUpdated === 0
  });
});
leasesRouter.get("/:id/settlement-preview", requireRole("agent"), (req, res) => {
  const leaseId = Number(req.params.id);
  const db = getDb();
  const lease = db.prepare(`
    SELECT l.*, un.unit_number, p.id AS property_id, p.name AS property_name,
           t.name AS tenant_name, t.email AS tenant_email, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.id = ?
  `).get(leaseId);
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  const arrearsRow = db.prepare(`
    SELECT COALESCE(SUM(total_amount - amount_paid), 0) AS unpaid
    FROM invoices
    WHERE lease_id = ? AND (total_amount - amount_paid) > 0.01
  `).get(leaseId);
  const outgoingInsp = db.prepare(`
    SELECT id, scheduled_date, status, estimated_deposit_deduction
    FROM inspections
    WHERE lease_id = ? AND inspection_type = 'Outgoing'
    ORDER BY id DESC
    LIMIT 1
  `).get(leaseId);
  const principal = Number(lease.deposit_principal || 0);
  const interest = Number(lease.deposit_interest_accrued || 0);
  const grossDeposit = Math.round((principal + interest) * 100) / 100;
  const arrearsDeduction = Math.round(Number(arrearsRow.unpaid || 0) * 100) / 100;
  const inspectionDamages = Math.round(Number(outgoingInsp?.estimated_deposit_deduction || 0) * 100) / 100;
  const netRefund = Math.round((grossDeposit - arrearsDeduction - inspectionDamages) * 100) / 100;
  res.json({
    lease,
    breakdown: {
      principal,
      interest,
      grossDeposit,
      arrearsDeduction,
      inspectionDamages,
      outgoingInspectionStatus: outgoingInsp?.status || "None Scheduled",
      netRefund
    }
  });
});
leasesRouter.post("/:id/settle-deposit", requireRole("agent"), (req, res) => {
  const leaseId = Number(req.params.id);
  const user = req.currentUser;
  const {
    arrears_deduction,
    damages_deduction,
    other_deduction,
    other_description,
    payout_reference
  } = req.body;
  const db = getDb();
  const lease = db.prepare(`
    SELECT l.*, un.unit_number, p.id AS property_id, p.name AS property_name, t.name AS tenant_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    WHERE l.id = ?
  `).get(leaseId);
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  if (String(lease.status) === "Ended") {
    res.status(409).json({ error: "Deposit for this lease has already been settled" });
    return;
  }
  const principal = Number(lease.deposit_principal || 0);
  const interest = Number(lease.deposit_interest_accrued || 0);
  const gross = Math.round((principal + interest) * 100) / 100;
  const arrears = Math.max(0, Number(arrears_deduction || 0));
  const damages = Math.max(0, Number(damages_deduction || 0));
  const other = Math.max(0, Number(other_deduction || 0));
  const totalDeductions = Math.round((arrears + damages + other) * 100) / 100;
  const netRefund = Math.round((gross - totalDeductions) * 100) / 100;
  const ref = String(payout_reference || `DEP-SETTLE-${String(lease.lease_code).split("-").pop()}`).trim();
  db.exec("BEGIN");
  try {
    const ended = db.prepare("UPDATE leases SET status = 'Ended' WHERE id = ? AND status != 'Ended'").run(leaseId);
    if (Number(ended.changes) === 0) {
      db.exec("ROLLBACK");
      res.status(409).json({ error: "Deposit for this lease has already been settled" });
      return;
    }
    applyDepositArrearsToInvoices(
      db,
      leaseId,
      Number(lease.landlord_id),
      Number(lease.tenant_id),
      arrears,
      ref,
      user.name
    );
    const otherActive = db.prepare(`
      SELECT id FROM leases WHERE unit_id = ? AND id != ? AND status != 'Ended' LIMIT 1
    `).get(Number(lease.unit_id), leaseId);
    if (!otherActive) {
      db.prepare("UPDATE units SET status = 'Vacant' WHERE id = ?").run(Number(lease.unit_id));
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  const summaryText = [
    `SECTION 54 TRUST DEPOSIT SETTLEMENT STATEMENT`,
    `Lease: ${String(lease.lease_code)} | Unit: ${String(lease.unit_number)}, ${String(lease.property_name)}`,
    `Tenant: ${String(lease.tenant_name)} | Reference: ${ref}`,
    `Deposit Principal: R ${principal.toFixed(2)} + Interest Accrued: R ${interest.toFixed(2)} = Gross: R ${gross.toFixed(2)}`,
    `Less Arrears: R ${arrears.toFixed(2)} | Less Inspection Damages: R ${damages.toFixed(2)} | Less Other (${String(other_description || "N/A")}): R ${other.toFixed(2)}`,
    `Net Deposit Refund to Tenant: R ${Math.max(0, netRefund).toFixed(2)}${netRefund < 0 ? ` (Shortfall Owed by Tenant: R ${Math.abs(netRefund).toFixed(2)})` : ""}`
  ].join("\n");
  db.prepare(`
    INSERT INTO documents (title, category, property_id, lease_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Trust & Deposit Settlement', ?, ?, ?, 'both', ?, '145 KB', ?)
  `).run(
    `Deposit Settlement \u2014 ${String(lease.lease_code)} (${String(lease.tenant_name)})`,
    Number(lease.property_id),
    leaseId,
    Number(lease.tenant_id),
    `Deposit_Settlement_${String(lease.lease_code)}.pdf`,
    summaryText
  );
  db.prepare(`
    INSERT INTO messages (thread_subject, participant_user_id, sender_user_id, property_id, body, is_read_by_agent, is_read_by_participant)
    VALUES (?, ?, ?, ?, ?, 1, 0)
  `).run(
    `Deposit Settlement Finalized \u2014 ${String(lease.lease_code)}`,
    Number(lease.tenant_id),
    user.id,
    Number(lease.property_id),
    `Your Section 54 trust deposit settlement for ${String(lease.unit_number)}, ${String(lease.property_name)} has been finalized (Ref: ${ref}). Gross Trust Held: R ${gross.toFixed(2)} | Total Deductions: R ${totalDeductions.toFixed(2)} | Net Refund: R ${Math.max(0, netRefund).toFixed(2)}.`
  );
  logAgencyActivity(
    user.agency_id || 1,
    user,
    "Trust Accounting",
    `Settled Deposit & Vacated ${String(lease.unit_number)} (${String(lease.lease_code)})`,
    `Gross R ${gross.toFixed(2)} \u2212 Deductions R ${totalDeductions.toFixed(2)} = Net Refund R ${Math.max(0, netRefund).toFixed(2)} (Ref: ${ref}).`
  );
  res.json({ ok: true, gross, totalDeductions, netRefund, reference: ref });
});

// server/routes/financials.ts
import { Router as Router6 } from "express";
var financialsRouter = Router6();
financialsRouter.get("/invoices", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let where = "";
  const params = [];
  if (user.role === "agency") {
    where = "WHERE p.agency_id = ?";
    params.push(user.agency_id || 1);
  } else if (user.role === "agent") {
    where = "WHERE p.assigned_agent_id = ?";
    params.push(user.id);
  } else if (user.role === "tenant") {
    where = "WHERE i.tenant_id = ?";
    params.push(user.id);
  } else if (user.role === "landlord") {
    where = "WHERE l.landlord_id = ?";
    params.push(user.id);
  }
  const sql = `
    SELECT i.*,
           l.lease_code, l.landlord_id,
           un.unit_number, p.name AS property_name, p.suburb,
           t.name AS tenant_name, t.email AS tenant_email
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = i.tenant_id
    ${where}
    ORDER BY i.billing_period DESC, i.id DESC
  `;
  const invoices = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const payments = user.role === "tenant" ? db.prepare("SELECT * FROM payments WHERE tenant_id = ? ORDER BY payment_date DESC, id DESC").all(user.id) : user.role === "agent" ? db.prepare(`
        SELECT pay.* FROM payments pay
        JOIN invoices i ON i.id = pay.invoice_id
        JOIN leases l ON l.id = i.lease_id
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.assigned_agent_id = ?
        ORDER BY pay.payment_date DESC, pay.id DESC LIMIT 100
      `).all(user.id) : db.prepare(`
        SELECT pay.* FROM payments pay
        JOIN invoices i ON i.id = pay.invoice_id
        JOIN leases l ON l.id = i.lease_id
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.agency_id = ?
        ORDER BY pay.payment_date DESC, pay.id DESC LIMIT 100
      `).all(user.agency_id || 1);
  res.json({ invoices, payments });
});
financialsRouter.post("/invoices", requireRole("agent"), (req, res) => {
  const {
    lease_id,
    billing_period,
    due_date,
    rent_amount,
    utilities_electricity,
    utilities_water,
    utilities_refuse_sewerage,
    other_charges,
    other_description
  } = req.body;
  if (!lease_id || !billing_period) {
    res.status(400).json({ error: "Lease and billing period are required" });
    return;
  }
  const db = getDb();
  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(Number(lease_id));
  if (!lease) {
    res.status(404).json({ error: "Lease not found" });
    return;
  }
  const rent = rent_amount !== void 0 ? Number(rent_amount) : Number(lease.monthly_rent);
  const elec = Number(utilities_electricity || 0);
  const water = Number(utilities_water || 0);
  const refuse = Number(utilities_refuse_sewerage || 0);
  const other = Number(other_charges || 0);
  const total = Math.round((rent + elec + water + refuse + other) * 100) / 100;
  const periodStr = String(billing_period);
  const invNum = `INV-${periodStr.replace("-", "")}-L${lease_id}-${Math.floor(10 + Math.random() * 89)}`;
  const result = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Unpaid', 'None')
  `).run(
    invNum,
    Number(lease_id),
    Number(lease.tenant_id),
    periodStr,
    `${periodStr}-01`,
    String(due_date || `${periodStr}-03`),
    rent,
    elec,
    water,
    refuse,
    other,
    String(other_description || ""),
    total
  );
  res.status(201).json({ id: Number(result.lastInsertRowid), invoice_number: invNum });
});
financialsRouter.post("/rent-run", requireRole("agent"), (req, res) => {
  const { billing_period, default_water, default_refuse } = req.body;
  const period = billing_period || "2027-01";
  const waterDef = Number(default_water ?? 450);
  const refuseDef = Number(default_refuse ?? 350);
  const db = getDb();
  const activeLeases = req.currentUser.role === "agent" ? db.prepare(`
        SELECT l.* FROM leases l
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
      `).all(req.currentUser.id) : db.prepare(`
        SELECT l.* FROM leases l
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.agency_id = ? AND l.status != 'Ended'
      `).all(req.currentUser.agency_id || 1);
  let createdCount = 0;
  const checkStmt = db.prepare("SELECT id FROM invoices WHERE lease_id = ? AND billing_period = ?");
  const insertStmt = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, '', ?, 0, 'Unpaid', 'None')
  `);
  for (const lease of activeLeases) {
    const existing = checkStmt.get(Number(lease.id), period);
    if (existing) continue;
    const rent = Number(lease.monthly_rent);
    const total = rent + waterDef + refuseDef;
    const invNum = `INV-${period.replace("-", "")}-${String(lease.lease_code).split("-").pop()}`;
    insertStmt.run(
      invNum,
      Number(lease.id),
      Number(lease.tenant_id),
      period,
      `${period}-01`,
      `${period}-03`,
      rent,
      waterDef,
      refuseDef,
      total
    );
    createdCount += 1;
  }
  logAgencyActivity(
    req.currentUser.agency_id || 1,
    req.currentUser,
    "Financials",
    `Monthly Rent Roll Run (${period})`,
    `Generated ${createdCount} rent & municipal utility invoices.`
  );
  res.json({ ok: true, createdCount, billing_period: period });
});
financialsRouter.post("/invoices/:id/pay", requireRole("agent", "tenant"), (req, res) => {
  const invoiceId = Number(req.params.id);
  const user = req.currentUser;
  const { amount, method, reference, payment_date } = req.body;
  const db = getDb();
  const inv = db.prepare(`
    SELECT i.*, l.landlord_id
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    WHERE i.id = ?
  `).get(invoiceId);
  if (!inv) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  if (user.role === "tenant" && Number(inv.tenant_id) !== user.id) {
    res.status(403).json({ error: "Cannot pay another tenant invoice" });
    return;
  }
  const remaining = Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid));
  const payAmount = amount ? Number(amount) : remaining;
  if (payAmount <= 0) {
    res.status(400).json({ error: "Payment amount must be greater than zero" });
    return;
  }
  const newPaid = Math.round((Number(inv.amount_paid) + payAmount) * 100) / 100;
  const newStatus = newPaid >= Number(inv.total_amount) - 0.01 ? "Paid" : "Partially Paid";
  const payRef = reference || `EFT-${Date.now().toString().slice(-6)}`;
  const payDate = payment_date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO payments (invoice_id, tenant_id, amount, payment_date, method, reference, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(invoiceId, Number(inv.tenant_id), payAmount, payDate, method || "EFT", payRef, user.role === "tenant" ? "Tenant Portal" : user.name);
  db.prepare(`
    UPDATE invoices
    SET amount_paid = ?, status = ?, arrears_stage = CASE WHEN ? = 'Paid' THEN 'None' ELSE arrears_stage END
    WHERE id = ?
  `).run(newPaid, newStatus, newStatus, invoiceId);
  const pendingStmt = db.prepare(`
    SELECT * FROM landlord_statements
    WHERE landlord_id = ? AND billing_period = ? AND status = 'Pending Payout'
  `).get(Number(inv.landlord_id), String(inv.billing_period));
  if (pendingStmt) {
    const landlord = db.prepare("SELECT commission_pct FROM users WHERE id = ?").get(Number(inv.landlord_id));
    const newGross = Math.round((Number(pendingStmt.gross_collected) + payAmount) * 100) / 100;
    const newFee = Math.round(newGross * (landlord.commission_pct / 100) * 100) / 100;
    const newVat = Math.round(newFee * 0.15 * 100) / 100;
    const newNet = Math.round((newGross - newFee - newVat - Number(pendingStmt.maintenance_deductions) - Number(pendingStmt.municipal_levy_deductions)) * 100) / 100;
    db.prepare(`
      UPDATE landlord_statements
      SET gross_collected = ?, management_fee_excl_vat = ?, vat_on_fee = ?, net_payout = ?
      WHERE id = ?
    `).run(newGross, newFee, newVat, newNet, Number(pendingStmt.id));
  }
  res.json({ ok: true, status: newStatus, amount_paid: newPaid, reference: payRef });
});
financialsRouter.post("/invoices/:id/arrears-notice", requireRole("agent"), (req, res) => {
  const invoiceId = Number(req.params.id);
  const { stage } = req.body;
  const nextStage = stage || "7-Day Demand Sent";
  const db = getDb();
  const inv = db.prepare(`
    SELECT i.*, un.property_id, un.unit_number, p.name AS property_name
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.id = ?
  `).get(invoiceId);
  if (!inv) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  db.prepare("UPDATE invoices SET arrears_stage = ?, status = 'Overdue' WHERE id = ?").run(nextStage, invoiceId);
  const outstanding = Math.round((Number(inv.total_amount) - Number(inv.amount_paid)) * 100) / 100;
  db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body, is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, 1, 0)
  `).run(
    `Account Arrears Notice \u2014 ${inv.invoice_number}`,
    Number(inv.tenant_id),
    req.currentUser.id,
    Number(inv.property_id),
    `OFFICIAL NOTICE (${nextStage}): Invoice ${inv.invoice_number} for ${inv.unit_number}, ${inv.property_name} has an overdue balance of R ${outstanding.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}. Please settle via EFT or upload proof of payment through your Tenant Portal.`
  );
  res.json({ ok: true, arrears_stage: nextStage });
});
financialsRouter.get("/statements", requireRole("agent", "landlord"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const where = user.role === "landlord" ? "WHERE ls.landlord_id = ?" : user.role === "agent" ? "WHERE ls.landlord_id IN (SELECT DISTINCT landlord_id FROM properties WHERE assigned_agent_id = ?)" : "WHERE u.agency_id = ?";
  const sql = `
    SELECT ls.*, u.name AS landlord_name, u.entity_name, u.bank_name, u.bank_account_masked, u.commission_pct
    FROM landlord_statements ls
    JOIN users u ON u.id = ls.landlord_id
    ${where}
    ORDER BY ls.billing_period DESC, ls.id DESC
  `;
  const statements = user.role === "landlord" || user.role === "agent" ? db.prepare(sql).all(user.id) : db.prepare(sql).all(user.agency_id || 1);
  res.json({ statements });
});
financialsRouter.post("/statements/generate", requireRole("agent"), (req, res) => {
  const { billing_period } = req.body;
  const period = billing_period || "2026-12";
  const db = getDb();
  const landlords = req.currentUser.role === "agent" ? db.prepare(`
          SELECT DISTINCT u.* FROM users u
          JOIN properties p ON p.landlord_id = u.id
          WHERE u.role = 'landlord' AND p.assigned_agent_id = ?
        `).all(req.currentUser.id) : db.prepare("SELECT * FROM users WHERE role = 'landlord' AND agency_id = ?").all(req.currentUser.agency_id || 1);
  let generated = 0;
  for (const ld of landlords) {
    const ldId = Number(ld.id);
    const exists = db.prepare("SELECT id FROM landlord_statements WHERE landlord_id = ? AND billing_period = ?").get(ldId, period);
    if (exists) continue;
    const grossRow = db.prepare(`
      SELECT COALESCE(SUM(i.amount_paid), 0) AS gross
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      WHERE l.landlord_id = ? AND i.billing_period = ?
    `).get(ldId, period);
    const maintRow = db.prepare(`
      SELECT COALESCE(SUM(mt.final_cost), 0) AS mcost
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.landlord_id = ? AND mt.status = 'Completed' AND mt.cost_responsibility = 'Landlord'
        AND substr(mt.completed_at, 1, 7) = ?
    `).get(ldId, period);
    const levyRow = db.prepare("SELECT COALESCE(SUM(monthly_levy_estimate), 0) AS levy FROM properties WHERE landlord_id = ?").get(ldId);
    const gross = Number(grossRow.gross || 0);
    const feePct = Number(ld.commission_pct || 8);
    const fee = Math.round(gross * (feePct / 100) * 100) / 100;
    const vat = Math.round(fee * 0.15 * 100) / 100;
    const maint = Number(maintRow.mcost || 0);
    const levy = Number(levyRow.levy || 0);
    const net = Math.round((gross - fee - vat - maint - levy) * 100) / 100;
    const initials = String(ld.avatar_initials || "LD");
    const stmtNum = `STMT-${initials}-${period.replace("-", "")}`;
    db.prepare(`
      INSERT INTO landlord_statements (
        statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
        vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Payout', 'Auto-generated monthly owner remittance statement.')
    `).run(stmtNum, ldId, period, gross, fee, vat, maint, levy, net);
    generated += 1;
  }
  res.json({ ok: true, generated, billing_period: period });
});
financialsRouter.post("/statements/:id/payout", requireRole("agent"), (req, res) => {
  const id = Number(req.params.id);
  const { payout_reference, payout_date } = req.body;
  const db = getDb();
  const ref = payout_reference || `EFT-OUT-${Date.now().toString().slice(-6)}`;
  const date = payout_date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  db.prepare(`
    UPDATE landlord_statements
    SET status = 'Paid Out', payout_reference = ?, payout_date = ?
    WHERE id = ?
  `).run(ref, date, id);
  res.json({ ok: true, payout_reference: ref, payout_date: date });
});

// server/routes/maintenance.ts
import { Router as Router7 } from "express";
var maintenanceRouter = Router7();
maintenanceRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let where = "";
  const params = [];
  if (user.role === "agency") {
    where = "WHERE p.agency_id = ?";
    params.push(user.agency_id || 1);
  } else if (user.role === "agent") {
    where = "WHERE p.assigned_agent_id = ?";
    params.push(user.id);
  } else if (user.role === "landlord") {
    where = "WHERE p.landlord_id = ?";
    params.push(user.id);
  } else if (user.role === "tenant") {
    where = "WHERE mt.tenant_id = ?";
    params.push(user.id);
  }
  const sql = `
    SELECT mt.*,
           un.unit_number, p.id AS property_id, p.name AS property_name, p.landlord_id,
           ld.name AS landlord_name, ld.maintenance_auto_approve_limit,
           t.name AS tenant_name, t.phone AS tenant_phone,
           c.company_name AS contractor_name, c.contact_person AS contractor_contact, c.phone AS contractor_phone, c.trade AS contractor_trade
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users t ON t.id = mt.tenant_id
    LEFT JOIN contractors c ON c.id = mt.contractor_id
    ${where}
    ORDER BY
      CASE mt.status
        WHEN 'Pending Landlord Approval' THEN 1
        WHEN 'Reported' THEN 2
        WHEN 'Awaiting Quote' THEN 3
        WHEN 'Approved & Scheduled' THEN 4
        WHEN 'In Progress' THEN 5
        ELSE 6
      END,
      mt.created_at DESC
  `;
  const ticketsRaw = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const quoteStmt = db.prepare("SELECT * FROM maintenance_quotes WHERE ticket_id = ? ORDER BY amount ASC, id ASC");
  const tickets = ticketsRaw.map((t) => ({
    ...t,
    quotes: quoteStmt.all(Number(t.id))
  }));
  const contractors = db.prepare("SELECT * FROM contractors WHERE COALESCE(agency_id, 1) = ? ORDER BY rating DESC, company_name ASC").all(user.agency_id || 1);
  res.json({ tickets, contractors });
});
maintenanceRouter.post("/", requireRole("agent", "tenant"), (req, res) => {
  const user = req.currentUser;
  const { unit_id, title, description, category, priority, access_instructions } = req.body;
  if (!title || !description) {
    res.status(400).json({ error: "Title and description are required" });
    return;
  }
  const db = getDb();
  let resolvedUnitId = unit_id ? Number(unit_id) : 0;
  let tenantId = null;
  if (user.role === "tenant") {
    tenantId = user.id;
    const lease = db.prepare("SELECT unit_id FROM leases WHERE tenant_id = ? AND status != 'Ended' LIMIT 1").get(user.id);
    if (!lease) {
      res.status(400).json({ error: "No active lease unit found for tenant" });
      return;
    }
    resolvedUnitId = lease.unit_id;
  } else if (resolvedUnitId) {
    const activeLease = db.prepare("SELECT tenant_id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(resolvedUnitId);
    tenantId = activeLease ? activeLease.tenant_id : null;
  }
  if (!resolvedUnitId) {
    res.status(400).json({ error: "Unit is required" });
    return;
  }
  const code = `MNT-2026-${Math.floor(200 + Math.random() * 799)}`;
  const result = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, title, description, category, priority,
      status, access_instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Reported', ?)
  `).run(
    code,
    resolvedUnitId,
    tenantId,
    String(title),
    String(description),
    String(category || "General Maintenance"),
    String(priority || "Medium"),
    String(access_instructions || "")
  );
  res.status(201).json({ id: Number(result.lastInsertRowid), ticket_code: code });
});
maintenanceRouter.put("/:id", requireRole("agent"), (req, res) => {
  const ticketId = Number(req.params.id);
  const {
    contractor_id,
    status,
    quoted_amount,
    quote_description,
    final_cost,
    cost_responsibility,
    scheduled_date,
    request_landlord_approval
  } = req.body;
  const db = getDb();
  const ticket = db.prepare(`
    SELECT mt.*, ld.maintenance_auto_approve_limit
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    WHERE mt.id = ?
  `).get(ticketId);
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const nextQuote = quoted_amount !== void 0 && quoted_amount !== "" ? Number(quoted_amount) : ticket.quoted_amount !== null ? Number(ticket.quoted_amount) : null;
  const limit = Number(ticket.maintenance_auto_approve_limit || 2500);
  let nextStatus = status ? String(status) : String(ticket.status);
  let approvalStatus = String(ticket.landlord_approval_status);
  if (request_landlord_approval || nextQuote !== null && nextQuote > limit && approvalStatus !== "Approved" && nextStatus !== "Completed") {
    nextStatus = "Pending Landlord Approval";
    approvalStatus = "Pending";
  }
  const completedAt = nextStatus === "Completed" ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ") : String(ticket.completed_at || "");
  db.prepare(`
    UPDATE maintenance_tickets
    SET contractor_id = COALESCE(?, contractor_id),
        status = ?,
        quoted_amount = ?,
        quote_description = COALESCE(?, quote_description),
        landlord_approval_status = ?,
        final_cost = COALESCE(?, final_cost),
        cost_responsibility = COALESCE(?, cost_responsibility),
        scheduled_date = COALESCE(?, scheduled_date),
        completed_at = ?
    WHERE id = ?
  `).run(
    contractor_id !== void 0 && contractor_id !== "" ? Number(contractor_id) : null,
    nextStatus,
    nextQuote,
    quote_description !== void 0 ? String(quote_description) : null,
    approvalStatus,
    final_cost !== void 0 && final_cost !== "" ? Number(final_cost) : null,
    cost_responsibility !== void 0 ? String(cost_responsibility) : null,
    scheduled_date !== void 0 ? String(scheduled_date) : null,
    completedAt,
    ticketId
  );
  res.json({ ok: true, status: nextStatus, landlord_approval_status: approvalStatus });
});
maintenanceRouter.post("/:id/landlord-decision", requireRole("landlord", "agent"), (req, res) => {
  const ticketId = Number(req.params.id);
  const { decision, landlord_notes } = req.body;
  if (decision !== "Approved" && decision !== "Declined") {
    res.status(400).json({ error: "Decision must be Approved or Declined" });
    return;
  }
  const db = getDb();
  const nextStatus = decision === "Approved" ? "Approved & Scheduled" : "Awaiting Quote";
  db.prepare(`
    UPDATE maintenance_tickets
    SET landlord_approval_status = ?,
        landlord_notes = ?,
        status = ?
    WHERE id = ?
  `).run(decision, landlord_notes || (decision === "Approved" ? "Approved via Landlord Portal." : "Please obtain an alternative quote."), nextStatus, ticketId);
  res.json({ ok: true, status: nextStatus, landlord_approval_status: decision });
});
maintenanceRouter.post("/contractors", requireRole("agent"), (req, res) => {
  const { company_name, contact_person, trade, phone, email, callout_fee } = req.body;
  if (!company_name || !trade || !phone) {
    res.status(400).json({ error: "Company name, trade, and phone are required" });
    return;
  }
  const db = getDb();
  const agencyId = req.currentUser.agency_id || 1;
  const result = db.prepare(`
    INSERT INTO contractors (agency_id, company_name, contact_person, trade, phone, email, callout_fee, rating, verified_insured)
    VALUES (?, ?, ?, ?, ?, ?, ?, 4.8, 1)
  `).run(
    agencyId,
    String(company_name),
    String(contact_person || ""),
    String(trade),
    String(phone),
    String(email || ""),
    Number(callout_fee || 550)
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
maintenanceRouter.post("/:id/quotes", requireRole("agent"), (req, res) => {
  const ticketId = Number(req.params.id);
  const { contractor_id, contractor_name, amount, lead_time_days, scope_notes } = req.body;
  if (!amount || Number(amount) <= 0) {
    res.status(400).json({ error: "A valid quote amount (ZAR) is required" });
    return;
  }
  const db = getDb();
  let resolvedName = String(contractor_name || "").trim();
  const cid = contractor_id ? Number(contractor_id) : null;
  if (cid && !resolvedName) {
    const cRow = db.prepare("SELECT company_name FROM contractors WHERE id = ?").get(cid);
    resolvedName = cRow?.company_name || "Contractor";
  }
  if (!resolvedName) resolvedName = "External Contractor";
  const result = db.prepare(`
    INSERT INTO maintenance_quotes (ticket_id, contractor_id, contractor_name, amount, lead_time_days, scope_notes, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Pending')
  `).run(ticketId, cid, resolvedName, Number(amount), Number(lead_time_days || 2), String(scope_notes || "").trim());
  db.prepare("UPDATE maintenance_tickets SET status = CASE WHEN status = 'Reported' THEN 'Awaiting Quote' ELSE status END WHERE id = ?").run(ticketId);
  const quote = db.prepare("SELECT * FROM maintenance_quotes WHERE id = ?").get(Number(result.lastInsertRowid));
  res.status(201).json({ quote });
});
maintenanceRouter.post("/:id/quotes/:quoteId/accept", requireRole("agent"), (req, res) => {
  const ticketId = Number(req.params.id);
  const quoteId = Number(req.params.quoteId);
  const user = req.currentUser;
  const db = getDb();
  const quote = db.prepare("SELECT * FROM maintenance_quotes WHERE id = ? AND ticket_id = ?").get(quoteId, ticketId);
  const ticket = db.prepare(`
    SELECT mt.*, ld.maintenance_auto_approve_limit
    FROM maintenance_tickets mt
    JOIN units un ON un.id = mt.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    WHERE mt.id = ?
  `).get(ticketId);
  if (!quote || !ticket) {
    res.status(404).json({ error: "Work order or quote not found" });
    return;
  }
  db.prepare("UPDATE maintenance_quotes SET status = CASE WHEN id = ? THEN 'Accepted' ELSE 'Declined' END WHERE ticket_id = ?").run(quoteId, ticketId);
  const amount = Number(quote.amount);
  const limit = Number(ticket.maintenance_auto_approve_limit || 2500);
  const needsLandlord = amount > limit;
  const nextStatus = needsLandlord ? "Pending Landlord Approval" : "Approved & Scheduled";
  const nextApproval = needsLandlord ? "Pending" : "Not Required";
  db.prepare(`
    UPDATE maintenance_tickets
    SET contractor_id = COALESCE(?, contractor_id),
        quoted_amount = ?,
        quote_description = ?,
        status = ?,
        landlord_approval_status = ?
    WHERE id = ?
  `).run(
    quote.contractor_id ? Number(quote.contractor_id) : null,
    amount,
    String(quote.scope_notes || `Accepted quote from ${String(quote.contractor_name)} (${Number(quote.lead_time_days || 2)}d lead time).`),
    nextStatus,
    nextApproval,
    ticketId
  );
  logAgencyActivity(
    user.agency_id || 1,
    user,
    "Maintenance",
    `Accepted Quote for ${String(ticket.ticket_code)} (${String(quote.contractor_name)})`,
    `R ${amount.toFixed(2)} \u2014 ${needsLandlord ? "Routed to Landlord for mandate approval." : "Auto-approved within owner mandate."}`
  );
  res.json({ ok: true, status: nextStatus, landlord_approval_status: nextApproval, needsLandlord });
});

// server/routes/inspections.ts
import { Router as Router8 } from "express";
var inspectionsRouter = Router8();
inspectionsRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let where = "";
  const params = [];
  if (user.role === "agency") {
    where = "WHERE p.agency_id = ?";
    params.push(user.agency_id || 1);
  } else if (user.role === "agent") {
    where = "WHERE p.assigned_agent_id = ?";
    params.push(user.id);
  } else if (user.role === "landlord") {
    where = "WHERE p.landlord_id = ?";
    params.push(user.id);
  } else if (user.role === "tenant") {
    where = "WHERE l.tenant_id = ?";
    params.push(user.id);
  }
  const sql = `
    SELECT i.*,
           un.unit_number, p.name AS property_name, p.suburb, p.city,
           l.lease_code, t.name AS tenant_name, ld.name AS landlord_name
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    JOIN properties p ON p.id = un.property_id
    LEFT JOIN leases l ON l.id = i.lease_id
    LEFT JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = p.landlord_id
    ${where}
    ORDER BY i.scheduled_date DESC, i.id DESC
  `;
  const inspections = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const itemStmt = db.prepare("SELECT * FROM inspection_items WHERE inspection_id = ? ORDER BY id ASC");
  const ingoingLookupStmt = db.prepare(`
    SELECT id FROM inspections
    WHERE unit_id = ? AND inspection_type = 'Ingoing' AND id != ?
    ORDER BY scheduled_date DESC, id DESC
    LIMIT 1
  `);
  const enriched = inspections.map((insp) => {
    const items = itemStmt.all(Number(insp.id));
    let ingoing_baseline = [];
    if (insp.inspection_type !== "Ingoing") {
      const ingoingRow = ingoingLookupStmt.get(Number(insp.unit_id), Number(insp.id));
      if (ingoingRow) {
        ingoing_baseline = itemStmt.all(ingoingRow.id);
      }
    }
    return {
      ...insp,
      items,
      ingoing_baseline
    };
  });
  res.json({ inspections: enriched });
});
inspectionsRouter.post("/", requireRole("agent"), (req, res) => {
  const { unit_id, lease_id, inspection_type, scheduled_date, overall_summary } = req.body;
  if (!unit_id || !inspection_type || !scheduled_date) {
    res.status(400).json({ error: "Unit, inspection type, and scheduled date are required" });
    return;
  }
  const db = getDb();
  let resolvedLeaseId = lease_id ? Number(lease_id) : null;
  if (!resolvedLeaseId) {
    const activeLease = db.prepare("SELECT id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(Number(unit_id));
    resolvedLeaseId = activeLease ? activeLease.id : null;
  }
  const result = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, ?, ?, 'Scheduled', ?)
  `).run(
    Number(unit_id),
    resolvedLeaseId,
    String(inspection_type),
    String(scheduled_date),
    String(overall_summary || "Scheduled statutory room-by-room condition inspection.")
  );
  const inspId = Number(result.lastInsertRowid);
  const defaultRooms = [
    "Entrance & Security",
    "Lounge & Dining Area",
    "Kitchen & Appliances",
    "Main Bedroom & BICs",
    "Bathrooms & Geyser",
    "Exterior / Balcony / Parking"
  ];
  const insertItem = db.prepare("INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes) VALUES (?, ?, 'Good', '')");
  for (const room of defaultRooms) insertItem.run(inspId, room);
  res.status(201).json({ id: inspId });
});
inspectionsRouter.put("/:id", requireRole("agent"), (req, res) => {
  const inspId = Number(req.params.id);
  const { status, overall_summary, agent_signed, items } = req.body;
  const db = getDb();
  let totalDeduction = 0;
  if (Array.isArray(items)) {
    const updateItem = db.prepare(`
      UPDATE inspection_items
      SET condition = ?, agent_notes = ?, estimated_repair_cost = ?, responsibility = ?
      WHERE id = ? AND inspection_id = ?
    `);
    for (const item of items) {
      const repairCost = Number(item.estimated_repair_cost || 0);
      if (item.responsibility === "Tenant Deposit") {
        totalDeduction += repairCost;
      }
      updateItem.run(
        item.condition,
        item.agent_notes || "",
        repairCost,
        item.responsibility || "None",
        item.id,
        inspId
      );
    }
  }
  const completedDate = status === "Awaiting Tenant Sign-Off" || status === "Completed & Signed" ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) : "";
  db.prepare(`
    UPDATE inspections
    SET status = COALESCE(?, status),
        overall_summary = COALESCE(?, overall_summary),
        agent_signed = COALESCE(?, agent_signed),
        completed_date = CASE WHEN ? != '' THEN ? ELSE completed_date END,
        estimated_deposit_deduction = ?
    WHERE id = ?
  `).run(
    status ?? null,
    overall_summary ?? null,
    agent_signed !== void 0 ? agent_signed ? 1 : 0 : null,
    completedDate,
    completedDate,
    totalDeduction,
    inspId
  );
  res.json({ ok: true, estimated_deposit_deduction: totalDeduction });
});
inspectionsRouter.post("/:id/tenant-sign", requireRole("tenant"), (req, res) => {
  const inspId = Number(req.params.id);
  const { tenant_overall_comment, item_comments } = req.body;
  const db = getDb();
  if (Array.isArray(item_comments)) {
    const stmt = db.prepare("UPDATE inspection_items SET tenant_notes = ? WHERE id = ? AND inspection_id = ?");
    for (const ic of item_comments) {
      stmt.run(ic.tenant_notes || "", ic.id, inspId);
    }
  }
  db.prepare(`
    UPDATE inspections
    SET tenant_signed = 1,
        tenant_overall_comment = ?,
        status = 'Completed & Signed',
        completed_date = CASE WHEN completed_date = '' THEN date('now') ELSE completed_date END
    WHERE id = ?
  `).run(tenant_overall_comment || "Acknowledged and co-signed via Tenant Portal.", inspId);
  res.json({ ok: true });
});
inspectionsRouter.post("/:id/items", requireRole("agent"), (req, res) => {
  const inspId = Number(req.params.id);
  const { room_area, condition, agent_notes } = req.body;
  if (!room_area?.trim()) {
    res.status(400).json({ error: "Room / area name is required" });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes)
    VALUES (?, ?, ?, ?)
  `).run(inspId, room_area.trim(), condition || "Good", (agent_notes || "").trim());
  const item = db.prepare("SELECT * FROM inspection_items WHERE id = ?").get(Number(result.lastInsertRowid));
  res.status(201).json({ item });
});
inspectionsRouter.post("/:id/items/:itemId/create-ticket", requireRole("agent"), (req, res) => {
  const inspId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  const user = req.currentUser;
  const db = getDb();
  const insp = db.prepare(`
    SELECT i.*, un.unit_number, p.name AS property_name, l.tenant_id
    FROM inspections i
    JOIN units un ON un.id = i.unit_id
    JOIN properties p ON p.id = un.property_id
    LEFT JOIN leases l ON l.id = i.lease_id
    WHERE i.id = ?
  `).get(inspId);
  const item = db.prepare("SELECT * FROM inspection_items WHERE id = ? AND inspection_id = ?").get(itemId, inspId);
  if (!insp || !item) {
    res.status(404).json({ error: "Inspection or room item not found" });
    return;
  }
  const code = `MNT-2026-${Math.floor(200 + Math.random() * 799)}`;
  const estCost = Number(item.estimated_repair_cost || 0);
  const resp = item.responsibility === "Tenant Deposit" ? "Tenant" : "Landlord";
  const title = `${String(insp.inspection_type)} Snag: ${String(item.room_area)}`;
  const desc = `Auto-created from ${String(insp.inspection_type)} inspection (${String(insp.scheduled_date)}) at ${String(insp.unit_number)}, ${String(insp.property_name)}. Condition: ${String(item.condition)}. Notes: ${String(item.agent_notes || "Action required.")}`;
  const result = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, title, description, category, priority,
      status, quoted_amount, cost_responsibility, access_instructions
    ) VALUES (?, ?, ?, ?, ?, 'General Maintenance', ?, 'Reported', ?, ?, 'Coordinate access via Managing Agent.')
  `).run(
    code,
    Number(insp.unit_id),
    insp.tenant_id ? Number(insp.tenant_id) : null,
    title,
    desc,
    item.condition === "Damaged / Action Needed" ? "High" : "Medium",
    estCost > 0 ? estCost : null,
    resp
  );
  logAgencyActivity(
    user.agency_id || 1,
    user,
    "Inspections",
    `Converted Inspection Snag \u2192 ${code}`,
    `${String(item.room_area)} (${String(insp.unit_number)}, ${String(insp.property_name)}) logged for repair.`
  );
  res.status(201).json({ id: Number(result.lastInsertRowid), ticket_code: code });
});

// server/routes/communications.ts
import { Router as Router9 } from "express";
var communicationsRouter = Router9();
communicationsRouter.get("/people", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const landlordsSql = user.role === "agent" ? `
      SELECT u.*,
        (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?) AS property_count,
        (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?) AS unit_count,
        (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.landlord_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended') AS active_rent_roll
      FROM users u
      WHERE u.role = 'landlord'
        AND EXISTS (SELECT 1 FROM properties p WHERE p.landlord_id = u.id AND p.assigned_agent_id = ?)
      ORDER BY u.name ASC
    ` : `
      SELECT u.*,
        (SELECT COUNT(*) FROM properties p WHERE p.landlord_id = u.id) AS property_count,
        (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.landlord_id = u.id) AS unit_count,
        (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l WHERE l.landlord_id = u.id AND l.status != 'Ended') AS active_rent_roll
      FROM users u
      WHERE u.role = 'landlord' AND u.agency_id = ?
      ORDER BY u.name ASC
    `;
  const landlords = user.role === "agent" ? db.prepare(landlordsSql).all(user.id, user.id, user.id, user.id) : db.prepare(landlordsSql).all(user.agency_id || 1);
  const tenantsSql = user.role === "agent" ? `
      SELECT u.*,
        (SELECT p.name || ' \u2014 ' || un.unit_number FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND p.assigned_agent_id = ? AND l.status != 'Ended' LIMIT 1) AS current_unit,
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
    ` : `
      SELECT u.*,
        (SELECT p.name || ' \u2014 ' || un.unit_number FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS current_unit,
        (SELECT l.monthly_rent FROM leases l WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS current_rent,
        (SELECT l.end_date FROM leases l WHERE l.tenant_id = u.id AND l.status != 'Ended' LIMIT 1) AS lease_end_date,
        (SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) FROM invoices i WHERE i.tenant_id = u.id) AS account_balance
      FROM users u
      WHERE u.role = 'tenant' AND u.agency_id = ?
      ORDER BY u.name ASC
    `;
  const tenants = user.role === "agent" ? db.prepare(tenantsSql).all(user.id, user.id, user.id, user.id) : db.prepare(tenantsSql).all(user.agency_id || 1);
  res.json({ landlords, tenants });
});
communicationsRouter.post("/people", requireRole("agent"), (req, res) => {
  const {
    role,
    name,
    email,
    phone,
    id_or_reg_number,
    fica_status,
    entity_name,
    tax_reference,
    bank_name,
    bank_account_masked,
    commission_pct,
    maintenance_auto_approve_limit,
    employer_or_business,
    monthly_net_income,
    emergency_contact_name,
    emergency_contact_phone
  } = req.body;
  if (!role || !name || !email) {
    res.status(400).json({ error: "Role, name, and email are required" });
    return;
  }
  const initials = String(name).trim().split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "PP";
  const db = getDb();
  const agencyId = req.currentUser.agency_id || 1;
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
    String(phone || ""),
    String(id_or_reg_number || ""),
    String(fica_status || "Verified"),
    initials,
    String(entity_name || ""),
    String(tax_reference || ""),
    String(bank_name || ""),
    String(bank_account_masked || ""),
    Number(commission_pct || 8),
    Number(maintenance_auto_approve_limit || 2500),
    String(employer_or_business || ""),
    Number(monthly_net_income || 0),
    String(emergency_contact_name || ""),
    String(emergency_contact_phone || ""),
    agencyId
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
communicationsRouter.get("/", (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const aid = user.agency_id || 1;
  let messages = [];
  if (user.role === "agency") {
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
  } else if (user.role === "agent") {
    messages = db.prepare(`
      SELECT m.*,
             s.name AS sender_name, s.role AS sender_role,
             part.name AS participant_name, part.role AS participant_role,
             p.name AS property_name
      FROM messages m
      JOIN users s ON s.id = m.sender_user_id
      JOIN users part ON part.id = m.participant_user_id
      LEFT JOIN properties p ON p.id = m.property_id
      WHERE p.assigned_agent_id = ? OR m.sender_user_id = ?
      ORDER BY m.created_at ASC
    `).all(user.id, user.id);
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
  let announcements = [];
  if (user.role === "agency") {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE COALESCE(p.agency_id, 1) = ?
      ORDER BY a.created_at DESC
    `).all(aid);
  } else if (user.role === "agent") {
    announcements = db.prepare(`
      SELECT a.*, p.name AS property_name
      FROM announcements a
      LEFT JOIN properties p ON p.id = a.property_id
      WHERE (a.property_id IS NULL AND ? = 1) OR p.assigned_agent_id = ?
      ORDER BY a.created_at DESC
    `).all(aid, user.id);
  } else if (user.role === "landlord") {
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
  let documents = [];
  if (user.role === "agency") {
    documents = db.prepare(`
      SELECT d.*, p.name AS property_name, l.lease_code
      FROM documents d
      LEFT JOIN properties p ON p.id = d.property_id
      LEFT JOIN leases l ON l.id = d.lease_id
      LEFT JOIN users ow ON ow.id = d.owner_user_id
      WHERE COALESCE(p.agency_id, ow.agency_id, 1) = ?
      ORDER BY d.uploaded_at DESC
    `).all(aid);
  } else if (user.role === "agent") {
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
  } else if (user.role === "landlord") {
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
communicationsRouter.post("/messages", (req, res) => {
  const user = req.currentUser;
  const { thread_subject, participant_user_id, property_id, body } = req.body;
  if (!thread_subject || !body) {
    res.status(400).json({ error: "Subject and message body are required" });
    return;
  }
  const resolvedParticipant = user.role === "agent" ? Number(participant_user_id) : user.id;
  if (!resolvedParticipant) {
    res.status(400).json({ error: "Recipient participant is required" });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(thread_subject),
    resolvedParticipant,
    user.id,
    property_id ? Number(property_id) : null,
    String(body),
    user.role === "agent" ? 1 : 0,
    user.role === "agent" ? 0 : 1
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
communicationsRouter.post("/threads/mark-read", (req, res) => {
  const user = req.currentUser;
  const { thread_subject, participant_user_id } = req.body;
  const db = getDb();
  if (user.role === "agent" && thread_subject && participant_user_id) {
    db.prepare("UPDATE messages SET is_read_by_agent = 1 WHERE thread_subject = ? AND participant_user_id = ?").run(thread_subject, participant_user_id);
  } else if (user.role !== "agent" && thread_subject) {
    db.prepare("UPDATE messages SET is_read_by_participant = 1 WHERE thread_subject = ? AND participant_user_id = ?").run(thread_subject, user.id);
  }
  res.json({ ok: true });
});
communicationsRouter.post("/announcements", requireRole("agent"), (req, res) => {
  const { title, body, audience, property_id, priority } = req.body;
  if (!title || !body) {
    res.status(400).json({ error: "Title and message body are required" });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO announcements (title, body, audience, property_id, priority)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    String(title),
    String(body),
    String(audience || "All"),
    property_id ? Number(property_id) : null,
    String(priority || "Normal")
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
communicationsRouter.post("/documents", requireRole("agent"), (req, res) => {
  const { title, category, property_id, lease_id, owner_user_id, visibility, file_name, summary_content } = req.body;
  if (!title || !category || !summary_content) {
    res.status(400).json({ error: "Title, category, and document content are required" });
    return;
  }
  const db = getDb();
  const safeName = String(file_name || `${String(title).replace(/[^a-zA-Z0-9]+/g, "_")}.pdf`);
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
    String(visibility || "both"),
    safeName,
    String(summary_content)
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// server/routes/leads.ts
import { Router as Router10 } from "express";
var leadsRouter = Router10();
leadsRouter.get("/", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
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
    ${user.role === "agent" ? `
    WHERE (
      p.assigned_agent_id = ?
      OR EXISTS (
        SELECT 1 FROM property_viewings pv2
        JOIN properties p2 ON p2.id = pv2.property_id
        WHERE pv2.lead_id = ld.id AND p2.assigned_agent_id = ?
      )
    )` : "WHERE ld.agency_id = ?"}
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
  const leads = user.role === "agent" ? db.prepare(leadsSql).all(user.id, user.id) : db.prepare(leadsSql).all(user.agency_id || 1);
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
    ${user.role === "agent" ? "WHERE p.assigned_agent_id = ?" : "WHERE p.agency_id = ?"}
    ORDER BY pv.viewing_date DESC, pv.id DESC
  `;
  const viewings = user.role === "agent" ? db.prepare(viewingsSql).all(user.id) : db.prepare(viewingsSql).all(user.agency_id || 1);
  const shownMap = /* @__PURE__ */ new Map();
  const leadAppMap = /* @__PURE__ */ new Map();
  for (const v of viewings) {
    if (v.lead_id === null || v.lead_id === void 0) continue;
    const lid = Number(v.lead_id);
    if (!shownMap.has(lid)) shownMap.set(lid, []);
    const appId = v.linked_application_id ? Number(v.linked_application_id) : null;
    const appStage = v.application_stage ? String(v.application_stage) : null;
    if (appId && appStage && !leadAppMap.has(lid)) {
      leadAppMap.set(lid, { id: appId, stage: appStage });
    }
    shownMap.get(lid).push({
      id: Number(v.id),
      label: v.unit_number ? `${String(v.property_name)} \u2014 ${String(v.unit_number)}` : String(v.property_name),
      viewing_date: String(v.viewing_date),
      status: String(v.status),
      interest_level: String(v.interest_level),
      application_id: appId,
      application_stage: appStage
    });
  }
  const directLeadApps = db.prepare("SELECT id, lead_id, stage FROM applications WHERE lead_id IS NOT NULL ORDER BY created_at DESC").all();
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
      viewings: shownMap.get(Number(ld.id)) || []
    };
  });
  const totalLeads = leads.length;
  const activeLeads = leads.filter((l) => l.status !== "Converted" && l.status !== "Cold / Lost").length;
  const totalShowingsCompleted = viewings.filter((v) => v.status === "Attended").length;
  const upcomingShowings = viewings.filter((v) => v.status === "Scheduled").length;
  const hotProspects = leads.filter((l) => l.temperature === "Hot" && l.status !== "Cold / Lost").length;
  const coldLeads = leads.filter((l) => l.temperature === "Cold").length;
  const convertedCount = leads.filter((l) => l.status === "Converted").length;
  const conversionRate = totalLeads > 0 ? Math.round(convertedCount / totalLeads * 100) : 0;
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
      conversionRate
    }
  });
});
leadsRouter.post("/", requireRole("agent"), (req, res) => {
  const {
    full_name,
    email,
    phone,
    source,
    status,
    temperature,
    budget_min,
    budget_max,
    preferred_area,
    desired_move_in,
    preferred_unit_id,
    next_follow_up,
    notes,
    log_initial_viewing,
    initial_viewing_date,
    initial_viewing_status,
    initial_viewing_feedback
  } = req.body;
  if (!full_name) {
    res.status(400).json({ error: "Lead full name is required" });
    return;
  }
  const db = getDb();
  const unitId = preferred_unit_id ? Number(preferred_unit_id) : null;
  const resolvedTemp = temperature === "Hot" || temperature === "Cold" ? String(temperature) : "Warm";
  const resolvedStatus = log_initial_viewing ? initial_viewing_status === "Attended" ? resolvedTemp === "Cold" ? "Cold / Lost" : "Shown Property" : "Viewing Scheduled" : String(status || (resolvedTemp === "Cold" ? "Cold / Lost" : "New Lead"));
  const agencyId = req.currentUser.agency_id || 1;
  const result = db.prepare(`
    INSERT INTO leads (
      full_name, email, phone, source, status, temperature, budget_min, budget_max,
      preferred_area, desired_move_in, preferred_unit_id, agency_id, next_follow_up, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(full_name),
    String(email || ""),
    String(phone || ""),
    String(source || "Property24"),
    resolvedStatus,
    resolvedTemp,
    Number(budget_min || 0),
    Number(budget_max || 0),
    String(preferred_area || ""),
    String(desired_move_in || ""),
    unitId,
    agencyId,
    String(next_follow_up || ""),
    String(notes || "")
  );
  const leadId = Number(result.lastInsertRowid);
  if (log_initial_viewing && unitId) {
    const unitRow = db.prepare("SELECT property_id FROM units WHERE id = ?").get(unitId);
    if (unitRow) {
      db.prepare(`
        INSERT INTO property_viewings (
          lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        leadId,
        unitRow.property_id,
        unitId,
        req.currentUser.name,
        String(initial_viewing_date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 16).replace("T", " ")),
        String(initial_viewing_status || "Scheduled"),
        initial_viewing_status === "Attended" ? resolvedTemp : "Pending",
        String(initial_viewing_feedback || "")
      );
    }
  }
  res.status(201).json({ id: leadId });
});
leadsRouter.put("/:id", requireRole("agent"), (req, res) => {
  const leadId = Number(req.params.id);
  const {
    full_name,
    email,
    phone,
    source,
    status,
    temperature,
    budget_min,
    budget_max,
    preferred_area,
    desired_move_in,
    preferred_unit_id,
    next_follow_up,
    notes
  } = req.body;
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
    full_name !== void 0 ? String(full_name) : null,
    email !== void 0 ? String(email) : null,
    phone !== void 0 ? String(phone) : null,
    source !== void 0 ? String(source) : null,
    status !== void 0 ? String(status) : null,
    temperature !== void 0 ? String(temperature) : null,
    budget_min !== void 0 ? Number(budget_min) : null,
    budget_max !== void 0 ? Number(budget_max) : null,
    preferred_area !== void 0 ? String(preferred_area) : null,
    desired_move_in !== void 0 ? String(desired_move_in) : null,
    preferred_unit_id !== void 0 ? 1 : null,
    preferred_unit_id ? Number(preferred_unit_id) : null,
    next_follow_up !== void 0 ? String(next_follow_up) : null,
    notes !== void 0 ? String(notes) : null,
    leadId
  );
  res.json({ ok: true });
});
leadsRouter.delete("/:id", requireRole("agent"), (req, res) => {
  const leadId = Number(req.params.id);
  const db = getDb();
  db.prepare("DELETE FROM leads WHERE id = ?").run(leadId);
  res.json({ ok: true });
});
leadsRouter.post("/viewings", requireRole("agent"), (req, res) => {
  const {
    lead_id,
    prospect_name,
    prospect_phone,
    prospect_email,
    prospect_source,
    property_id,
    unit_id,
    agent_name,
    viewing_date,
    status,
    interest_level,
    feedback,
    follow_up_action
  } = req.body;
  const hasLead = Boolean(lead_id);
  const hasProspect = Boolean(prospect_name && String(prospect_name).trim());
  if (!hasLead && !hasProspect || !property_id && !unit_id || !viewing_date) {
    res.status(400).json({ error: "Lead or prospect name, property/unit, and viewing date are required" });
    return;
  }
  const db = getDb();
  let resolvedPropertyId = property_id ? Number(property_id) : 0;
  const resolvedUnitId = unit_id ? Number(unit_id) : null;
  if (!resolvedPropertyId && resolvedUnitId) {
    const u = db.prepare("SELECT property_id FROM units WHERE id = ?").get(resolvedUnitId);
    if (!u) {
      res.status(404).json({ error: "Unit not found" });
      return;
    }
    resolvedPropertyId = u.property_id;
  }
  const viewingStatus = String(status || "Scheduled");
  const resolvedLeadId = hasLead ? Number(lead_id) : null;
  const resolvedInterest = String(interest_level || (viewingStatus === "Attended" ? "Warm" : "Pending"));
  const result = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resolvedLeadId,
    hasProspect ? String(prospect_name).trim() : "",
    String(prospect_phone || ""),
    String(prospect_email || ""),
    String(prospect_source || "Property24"),
    resolvedPropertyId,
    resolvedUnitId,
    String(agent_name || req.currentUser.name),
    String(viewing_date),
    viewingStatus,
    resolvedInterest,
    String(feedback || ""),
    String(follow_up_action || "")
  );
  if (resolvedLeadId) {
    const lead = db.prepare("SELECT status FROM leads WHERE id = ?").get(resolvedLeadId);
    if (lead && lead.status !== "Converted" && lead.status !== "Application Sent") {
      if (viewingStatus === "Attended") {
        const temp = resolvedInterest === "Hot" || resolvedInterest === "Cold" ? resolvedInterest : "Warm";
        db.prepare("UPDATE leads SET status = ?, temperature = ? WHERE id = ?").run(
          temp === "Cold" ? "Cold / Lost" : "Shown Property",
          temp,
          resolvedLeadId
        );
      } else if (viewingStatus === "Scheduled" && (lead.status === "New Lead" || lead.status === "Contacted")) {
        db.prepare("UPDATE leads SET status = 'Viewing Scheduled' WHERE id = ?").run(resolvedLeadId);
      }
    }
  }
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
leadsRouter.put("/viewings/:id", requireRole("agent"), (req, res) => {
  const viewingId = Number(req.params.id);
  const { viewing_date, status, interest_level, feedback, follow_up_action } = req.body;
  const db = getDb();
  const existing = db.prepare("SELECT lead_id, status FROM property_viewings WHERE id = ?").get(viewingId);
  if (!existing) {
    res.status(404).json({ error: "Viewing record not found" });
    return;
  }
  db.prepare(`
    UPDATE property_viewings
    SET viewing_date = COALESCE(?, viewing_date),
        status = COALESCE(?, status),
        interest_level = COALESCE(?, interest_level),
        feedback = COALESCE(?, feedback),
        follow_up_action = COALESCE(?, follow_up_action)
    WHERE id = ?
  `).run(
    viewing_date !== void 0 ? String(viewing_date) : null,
    status !== void 0 ? String(status) : null,
    interest_level !== void 0 ? String(interest_level) : null,
    feedback !== void 0 ? String(feedback) : null,
    follow_up_action !== void 0 ? String(follow_up_action) : null,
    viewingId
  );
  if (existing.lead_id && (status === "Attended" || interest_level === "Hot" || interest_level === "Warm" || interest_level === "Cold")) {
    const temp = interest_level === "Hot" || interest_level === "Cold" || interest_level === "Warm" ? String(interest_level) : null;
    if (temp) {
      db.prepare("UPDATE leads SET temperature = ? WHERE id = ?").run(temp, existing.lead_id);
    }
    if (status === "Attended") {
      const lead = db.prepare("SELECT status FROM leads WHERE id = ?").get(existing.lead_id);
      if (lead && (lead.status === "New Lead" || lead.status === "Contacted" || lead.status === "Viewing Scheduled")) {
        db.prepare("UPDATE leads SET status = ? WHERE id = ?").run(
          temp === "Cold" ? "Cold / Lost" : "Shown Property",
          existing.lead_id
        );
      }
    }
  }
  res.json({ ok: true });
});
leadsRouter.post("/viewings/:id/complete", requireRole("agent"), (req, res) => {
  const viewingId = Number(req.params.id);
  const {
    attendance,
    temperature,
    feedback,
    follow_up_action,
    budget_min,
    budget_max,
    next_follow_up,
    create_application
  } = req.body;
  const db = getDb();
  const viewing = db.prepare(`
    SELECT pv.*, p.suburb, un.market_rent
    FROM property_viewings pv
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE pv.id = ?
  `).get(viewingId);
  if (!viewing) {
    res.status(404).json({ error: "Viewing appointment not found" });
    return;
  }
  const finalAttendance = attendance || "Attended";
  const finalTemp = temperature === "Hot" || temperature === "Cold" ? temperature : finalAttendance === "No-Show" || finalAttendance === "Cancelled" ? "Cold" : "Warm";
  let resolvedLeadId = viewing.lead_id ? Number(viewing.lead_id) : null;
  let createdNewLead = false;
  const targetLeadStatus = finalAttendance === "Attended" ? finalTemp === "Cold" ? "Cold / Lost" : "Shown Property" : "Cold / Lost";
  if (!resolvedLeadId) {
    const rent = Number(viewing.market_rent || 15e3);
    const created = db.prepare(`
      INSERT INTO leads (
        full_name, email, phone, source, status, temperature, budget_min, budget_max,
        preferred_area, desired_move_in, preferred_unit_id, next_follow_up, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2027-01-01', ?, ?, ?)
    `).run(
      String(viewing.prospect_name || "Viewing Prospect"),
      String(viewing.prospect_email || ""),
      String(viewing.prospect_phone || ""),
      String(viewing.prospect_source || "Property24"),
      targetLeadStatus,
      finalTemp,
      budget_min !== void 0 ? Number(budget_min) : Math.round(rent * 0.85),
      budget_max !== void 0 ? Number(budget_max) : Math.round(rent * 1.15),
      String(viewing.suburb || ""),
      viewing.unit_id ? Number(viewing.unit_id) : null,
      String(next_follow_up || ""),
      String(feedback || viewing.feedback || "")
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
      String(next_follow_up || ""),
      String(next_follow_up || ""),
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
    String(feedback || ""),
    String(follow_up_action || ""),
    viewingId
  );
  let applicationId = viewing.application_id ? Number(viewing.application_id) : null;
  if (create_application && !applicationId) {
    const leadRow = resolvedLeadId ? db.prepare("SELECT * FROM leads WHERE id = ?").get(resolvedLeadId) : void 0;
    let targetUnitId = viewing.unit_id ? Number(viewing.unit_id) : 0;
    if (!targetUnitId) {
      const propUnit = db.prepare("SELECT id FROM units WHERE property_id = ? ORDER BY CASE WHEN status != 'Occupied' THEN 1 ELSE 2 END LIMIT 1").get(Number(viewing.property_id));
      targetUnitId = propUnit?.id || 0;
    }
    if (targetUnitId) {
      const applicantName = String(leadRow?.full_name || viewing.prospect_name || "Viewing Prospect");
      const applicantEmail = String(leadRow?.email || viewing.prospect_email || `${applicantName.toLowerCase().replace(/\s+/g, ".")}@prospect.co.za`);
      const applicantPhone = String(leadRow?.phone || viewing.prospect_phone || "");
      const rent = Number(viewing.market_rent || 15e3);
      const estIncome = Math.max(Number(leadRow?.budget_max || rent) * 3.4, 45e3);
      const appNotes = [
        `Linked from completed viewing on ${String(viewing.viewing_date)} (${finalTemp} Lead).`,
        String(feedback || viewing.feedback || "")
      ].filter(Boolean).join(" ");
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
        String(viewing.viewing_date || ""),
        String(leadRow?.desired_move_in || "2027-01-01"),
        appNotes
      );
      applicationId = Number(appRes.lastInsertRowid);
      db.prepare("UPDATE property_viewings SET application_id = ? WHERE id = ?").run(applicationId, viewingId);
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
    applicationId
  });
});
leadsRouter.post("/viewings/:id/create-application", requireRole("agent"), (req, res) => {
  const viewingId = Number(req.params.id);
  const { net_monthly_income, desired_move_in } = req.body || {};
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
  `).get(viewingId);
  if (!viewing) {
    res.status(404).json({ error: "Viewing record not found" });
    return;
  }
  if (viewing.application_id) {
    res.json({ ok: true, applicationId: Number(viewing.application_id), alreadyLinked: true });
    return;
  }
  let targetUnitId = viewing.unit_id ? Number(viewing.unit_id) : 0;
  if (!targetUnitId) {
    const propUnit = db.prepare("SELECT id FROM units WHERE property_id = ? ORDER BY CASE WHEN status != 'Occupied' THEN 1 ELSE 2 END LIMIT 1").get(Number(viewing.property_id));
    targetUnitId = propUnit?.id || 0;
  }
  if (!targetUnitId) {
    res.status(400).json({ error: "No unit available on this property to attach an application" });
    return;
  }
  const applicantName = String(viewing.resolved_name || "Viewing Prospect");
  const applicantEmail = String(viewing.resolved_email || `${applicantName.toLowerCase().replace(/\s+/g, ".")}@prospect.co.za`);
  const applicantPhone = String(viewing.resolved_phone || "");
  const rent = Number(viewing.market_rent || 15e3);
  const estIncome = net_monthly_income ? Number(net_monthly_income) : Math.max(Number(viewing.lead_budget_max || rent) * 3.4, 45e3);
  const stage = viewing.status === "Scheduled" ? "Viewing Scheduled" : "FICA & Credit Vetting";
  const notes = [
    `Linked from property viewing on ${String(viewing.viewing_date)} (${String(viewing.resolved_source)} \u2022 ${String(viewing.lead_temperature || viewing.interest_level || "Warm")}).`,
    String(viewing.feedback || "")
  ].filter(Boolean).join(" ");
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
    String(viewing.viewing_date || ""),
    String(desired_move_in || viewing.lead_move_in || "2027-01-01"),
    stage,
    notes
  );
  const applicationId = Number(appRes.lastInsertRowid);
  db.prepare("UPDATE property_viewings SET application_id = ? WHERE id = ?").run(applicationId, viewingId);
  if (viewing.lead_id) {
    db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(Number(viewing.lead_id));
  }
  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(targetUnitId);
  res.status(201).json({ ok: true, applicationId, alreadyLinked: false });
});
leadsRouter.post("/:id/convert-to-application", requireRole("agent"), (req, res) => {
  const leadId = Number(req.params.id);
  const { unit_id, net_monthly_income } = req.body;
  const db = getDb();
  const lead = db.prepare("SELECT * FROM leads WHERE id = ?").get(leadId);
  if (!lead) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }
  let targetUnitId = unit_id ? Number(unit_id) : 0;
  if (!targetUnitId) {
    const lastViewing = db.prepare(`
      SELECT unit_id, viewing_date FROM property_viewings
      WHERE lead_id = ? AND unit_id IS NOT NULL
      ORDER BY CASE WHEN status = 'Attended' THEN 1 ELSE 2 END, viewing_date DESC
      LIMIT 1
    `).get(leadId);
    targetUnitId = lastViewing?.unit_id || Number(lead.preferred_unit_id || 0);
  }
  if (!targetUnitId) {
    const fallbackUnit = db.prepare("SELECT id FROM units WHERE status != 'Occupied' LIMIT 1").get();
    targetUnitId = fallbackUnit?.id || 0;
  }
  if (!targetUnitId) {
    res.status(400).json({ error: "Select a target unit before converting to an application" });
    return;
  }
  const lastViewingForLink = db.prepare(`
    SELECT id, viewing_date, feedback FROM property_viewings
    WHERE lead_id = ?
    ORDER BY CASE WHEN unit_id = ? THEN 1 ELSE 2 END, CASE WHEN status = 'Attended' THEN 1 ELSE 2 END, viewing_date DESC
    LIMIT 1
  `).get(leadId, targetUnitId);
  const estIncome = net_monthly_income ? Number(net_monthly_income) : Math.max(Number(lead.budget_max || 15e3) * 3.4, 45e3);
  const notes = [
    `Converted from Leads & Viewings (${String(lead.source)} \u2022 ${String(lead.temperature || "Warm")} Lead).`,
    lastViewingForLink ? `Shown on ${lastViewingForLink.viewing_date}: ${lastViewingForLink.feedback}` : "",
    String(lead.notes || "")
  ].filter(Boolean).join(" ");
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
    String(lead.email || `${String(lead.full_name).toLowerCase().replace(/\s+/g, ".")}@prospect.co.za`),
    String(lead.phone || ""),
    estIncome,
    lastViewingForLink?.viewing_date || "",
    String(lead.desired_move_in || "2027-01-01"),
    notes
  );
  const applicationId = Number(appRes.lastInsertRowid);
  if (lastViewingForLink) {
    db.prepare("UPDATE property_viewings SET application_id = ? WHERE id = ?").run(applicationId, lastViewingForLink.id);
  }
  db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(leadId);
  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(targetUnitId);
  res.status(201).json({ ok: true, applicationId });
});
function escapeIcsText(val) {
  return val.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}
function formatIcsLocalDateTime(viewingDate, addMinutes = 0) {
  const cleaned = viewingDate.trim();
  const datePart = cleaned.slice(0, 10);
  const timePart = cleaned.length >= 16 ? cleaned.slice(11, 16) : "10:00";
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 12) - 1, d || 7, hh || 10, (mm || 0) + addMinutes, 0));
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}
leadsRouter.get("/calendar.ics", (_req, res) => {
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
  `).all();
  const nowStamp = `${(/* @__PURE__ */ new Date()).toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PropPulse SA//Viewing Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:PropPulse SA \u2014 Viewing Calendar",
    "X-WR-TIMEZONE:Africa/Johannesburg"
  ];
  for (const v of viewings) {
    const startStr = formatIcsLocalDateTime(String(v.viewing_date || "2026-12-07 10:00"), 0);
    const endStr = formatIcsLocalDateTime(String(v.viewing_date || "2026-12-07 10:00"), 45);
    const unitLabel = v.unit_number ? ` (${String(v.unit_number)})` : "";
    const summary = `Viewing: ${String(v.property_name)}${unitLabel} \u2014 ${String(v.lead_name)}`;
    const location = [v.street_address, v.suburb, v.city, "South Africa"].filter(Boolean).join(", ");
    const descParts = [
      `Prospect: ${String(v.lead_name)}`,
      v.lead_phone ? `Phone: ${String(v.lead_phone)}` : "",
      v.lead_email ? `Email: ${String(v.lead_email)}` : "",
      `Source: ${String(v.lead_source || "Direct")}`,
      `Status: ${String(v.status)} (${String(v.interest_level)})`,
      v.market_rent ? `Rent: R ${Number(v.market_rent).toLocaleString("en-ZA")}/mo` : "",
      v.feedback ? `Notes: ${String(v.feedback)}` : "",
      v.follow_up_action ? `Next Step: ${String(v.follow_up_action)}` : ""
    ].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:viewing-${Number(v.id)}@proppulse.co.za`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=Africa/Johannesburg:${startStr}`,
      `DTEND;TZID=Africa/Johannesburg:${endStr}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `LOCATION:${escapeIcsText(location)}`,
      `DESCRIPTION:${escapeIcsText(descParts)}`,
      `STATUS:${v.status === "Cancelled" ? "CANCELLED" : "CONFIRMED"}`,
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  if (_req.query.download === "1") {
    res.setHeader("Content-Disposition", 'attachment; filename="proppulse-viewings.ics"');
  }
  res.send(lines.join("\r\n"));
});

// server/routes/agency.ts
import { Router as Router11 } from "express";
import crypto from "node:crypto";
var agencyRouter = Router11();
agencyRouter.get("/overview", requireRole("agency"), (req, res) => {
  const db = getDb();
  const agencyId = req.currentUser.agency_id || 1;
  const settings = db.prepare("SELECT * FROM agency_settings WHERE id = ?").get(agencyId) || db.prepare("SELECT * FROM agency_settings WHERE id = 1").get();
  const unitStats = db.prepare(`
    SELECT
      COUNT(*) AS total_units,
      SUM(CASE WHEN un.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied_units
    FROM units un
    JOIN properties p ON p.id = un.property_id
    WHERE p.agency_id = ?
  `).get(agencyId);
  const propCount = Number(db.prepare("SELECT COUNT(*) AS c FROM properties WHERE agency_id = ?").get(agencyId).c);
  const landlordCount = Number(db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'landlord' AND agency_id = ?").get(agencyId).c);
  const tenantCount = Number(db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'tenant' AND agency_id = ?").get(agencyId).c);
  const activeRentRoll = Number(db.prepare(`
    SELECT COALESCE(SUM(l.monthly_rent), 0) AS s
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
  `).get(agencyId).s);
  const decFinancials = db.prepare(`
    SELECT
      COALESCE(SUM(i.total_amount), 0) AS billed,
      COALESCE(SUM(i.amount_paid), 0) AS collected
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.billing_period = '2026-12' AND p.agency_id = ?
  `).get(agencyId);
  const arrearsTotal = Number(db.prepare(`
    SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS s
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0 AND p.agency_id = ?
  `).get(agencyId).s);
  const trustRow = db.prepare(`
    SELECT
      COALESCE(SUM(l.deposit_principal), 0) AS principal,
      COALESCE(SUM(l.deposit_interest_accrued), 0) AS interest
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
  `).get(agencyId);
  const decCommission = db.prepare(`
    SELECT
      COALESCE(SUM(ls.management_fee_excl_vat), 0) AS fee_excl_vat,
      COALESCE(SUM(ls.vat_on_fee), 0) AS vat_on_fee,
      COALESCE(SUM(ls.net_payout), 0) AS landlord_net_payout
    FROM landlord_statements ls
    JOIN users ld ON ld.id = ls.landlord_id
    WHERE ls.billing_period = '2026-12' AND ld.agency_id = ?
  `).get(agencyId);
  const revenueTrend = db.prepare(`
    SELECT
      ls.billing_period AS period,
      ROUND(SUM(ls.gross_collected), 2) AS gross_collected,
      ROUND(SUM(ls.management_fee_excl_vat), 2) AS agency_fee_excl_vat,
      ROUND(SUM(ls.management_fee_excl_vat + ls.vat_on_fee), 2) AS agency_fee_incl_vat,
      ROUND(SUM(ls.net_payout), 2) AS landlord_payouts
    FROM landlord_statements ls
    JOIN users ld ON ld.id = ls.landlord_id
    WHERE ld.agency_id = ?
    GROUP BY ls.billing_period
    ORDER BY ls.billing_period ASC
    LIMIT 6
  `).all(agencyId);
  const agentsRaw = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.id_or_reg_number AS ffc_number, u.avatar_initials,
           u.branch, u.agent_split_pct, u.monthly_target, u.ffc_expiry_date,
           (SELECT COUNT(*) FROM properties p WHERE p.assigned_agent_id = u.id) AS property_count,
           (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id) AS unit_count,
           (SELECT COUNT(*) FROM units un JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND un.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND l.status != 'Ended') AS managed_rent_roll,
           (SELECT COALESCE(SUM(l.monthly_rent * (p.commission_pct / 100.0)), 0) FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = u.id AND l.status != 'Ended') AS gross_monthly_commission,
           (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = u.id AND pv.status = 'Attended') AS showings_completed
    FROM users u
    WHERE u.role = 'agent' AND u.agency_id = ?
    ORDER BY managed_rent_roll DESC, u.name ASC
  `).all(agencyId);
  const agents = agentsRaw.map((a) => {
    const grossComm = Math.round(Number(a.gross_monthly_commission || 0) * 100) / 100;
    const splitPct = Number(a.agent_split_pct || 60);
    const agentPayout = Math.round(grossComm * (splitPct / 100) * 100) / 100;
    const agencyRetained = Math.round((grossComm - agentPayout) * 100) / 100;
    const target = Number(a.monthly_target || 1e4);
    const targetPct = target > 0 ? Math.min(150, Math.round(grossComm / target * 100)) : 0;
    return {
      ...a,
      gross_monthly_commission: grossComm,
      agent_payout: agentPayout,
      agency_retained: agencyRetained,
      target_attainment_pct: targetPct
    };
  });
  const totalAgentPayouts = agents.reduce((s, a) => s + Number(a.agent_payout), 0);
  const totalAgencyRetained = agents.reduce((s, a) => s + Number(a.agency_retained), 0);
  const properties = db.prepare(`
    SELECT p.id, p.name, p.category, p.suburb, p.city, p.province, p.commission_pct, p.assigned_agent_id,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           ag.name AS assigned_agent_name, ag.branch AS assigned_agent_branch,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id) AS total_units,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id AND u.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units u ON u.id = l.unit_id WHERE u.property_id = p.id AND l.status != 'Ended') AS rent_roll
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN users ag ON ag.id = p.assigned_agent_id
    WHERE p.agency_id = ?
    ORDER BY p.name ASC
  `).all(agencyId);
  const trustLedger = db.prepare(`
    SELECT l.id, l.lease_code, l.trust_account_ref, l.deposit_principal, l.deposit_interest_rate,
           l.deposit_interest_accrued, l.start_date, l.end_date, l.status,
           un.unit_number, p.name AS property_name, t.name AS tenant_name, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.status != 'Ended' AND p.agency_id = ?
    ORDER BY l.deposit_principal DESC
  `).all(agencyId);
  const cocRisks = db.prepare(`
    SELECT c.id, c.cert_type, c.certificate_number, c.expiry_date, c.status, p.name AS property_name, p.city
    FROM compliance_certificates c
    JOIN properties p ON p.id = c.property_id
    WHERE c.status IN ('Expired', 'Expiring Soon') AND p.agency_id = ?
    ORDER BY c.expiry_date ASC
  `).all(agencyId);
  const ffcRisks = agents.filter((a) => String(a.ffc_expiry_date || "") <= "2027-01-31").map((a) => ({
    agent_id: a.id,
    agent_name: a.name,
    ffc_number: a.ffc_number,
    ffc_expiry_date: a.ffc_expiry_date,
    branch: a.branch
  }));
  const leadStats = db.prepare(`
    SELECT
      COUNT(*) AS total_leads,
      SUM(CASE WHEN temperature = 'Hot' THEN 1 ELSE 0 END) AS hot_leads,
      SUM(CASE WHEN temperature = 'Cold' THEN 1 ELSE 0 END) AS cold_leads,
      (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE pv.status = 'Scheduled' AND p.agency_id = ?) AS upcoming_viewings,
      (SELECT COUNT(*) FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE pv.status = 'Attended' AND p.agency_id = ?) AS completed_viewings
    FROM leads
    WHERE agency_id = ?
  `).get(agencyId, agencyId, agencyId);
  res.json({
    settings,
    kpis: {
      totalProperties: propCount,
      totalUnits: unitStats.total_units || 0,
      occupiedUnits: unitStats.occupied_units || 0,
      occupancyRate: unitStats.total_units ? Math.round((unitStats.occupied_units || 0) / unitStats.total_units * 100) : 0,
      landlordCount,
      tenantCount,
      activeAgentCount: agents.length,
      activeRentRoll,
      decBilled: decFinancials.billed,
      decCollected: decFinancials.collected,
      collectionRate: decFinancials.billed > 0 ? Math.round(decFinancials.collected / decFinancials.billed * 100) : 0,
      arrearsTotal,
      trustPrincipal: trustRow.principal,
      trustInterest: trustRow.interest,
      trustTotal: trustRow.principal + trustRow.interest,
      decCommissionExclVat: decCommission.fee_excl_vat,
      decCommissionVat: decCommission.vat_on_fee,
      decCommissionInclVat: decCommission.fee_excl_vat + decCommission.vat_on_fee,
      projectedAgentPayouts: Math.round(totalAgentPayouts * 100) / 100,
      projectedAgencyRetained: Math.round(totalAgencyRetained * 100) / 100
    },
    revenueTrend,
    agents,
    properties,
    trustLedger,
    cocRisks,
    ffcRisks,
    leadStats
  });
});
agencyRouter.post("/agents", requireRole("agency"), (req, res) => {
  const { name, email, phone, ffc_number, ffc_expiry_date, branch, agent_split_pct, monthly_target } = req.body;
  if (!name || !email) {
    res.status(400).json({ error: "Agent name and email are required" });
    return;
  }
  const agencyId = req.currentUser.agency_id || 1;
  const agencyEntity = req.currentUser.entity_name || "PropPulse SA";
  const initials = String(name).trim().split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "AG";
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    ) VALUES ('agent', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(name),
    String(email),
    String(phone || ""),
    String(ffc_number || `FFC-2026-${Math.floor(1e4 + Math.random() * 89999)}`),
    initials,
    agencyEntity,
    String(branch || req.currentUser.branch || "Cape Town"),
    Number(agent_split_pct || 60),
    Number(monthly_target || 1e4),
    String(ffc_expiry_date || "2027-12-31"),
    agencyId
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
agencyRouter.put("/agents/:id", requireRole("agency"), (req, res) => {
  const agentId = Number(req.params.id);
  const { branch, agent_split_pct, monthly_target, ffc_number, ffc_expiry_date, phone } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE users
    SET branch = COALESCE(?, branch),
        agent_split_pct = COALESCE(?, agent_split_pct),
        monthly_target = COALESCE(?, monthly_target),
        id_or_reg_number = COALESCE(?, id_or_reg_number),
        ffc_expiry_date = COALESCE(?, ffc_expiry_date),
        phone = COALESCE(?, phone)
    WHERE id = ? AND role = 'agent'
  `).run(
    branch !== void 0 ? String(branch) : null,
    agent_split_pct !== void 0 ? Number(agent_split_pct) : null,
    monthly_target !== void 0 ? Number(monthly_target) : null,
    ffc_number !== void 0 ? String(ffc_number) : null,
    ffc_expiry_date !== void 0 ? String(ffc_expiry_date) : null,
    phone !== void 0 ? String(phone) : null,
    agentId
  );
  res.json({ ok: true });
});
agencyRouter.put("/properties/:id/assign", requireRole("agency"), (req, res) => {
  const propertyId = Number(req.params.id);
  const { assigned_agent_id } = req.body;
  if (!assigned_agent_id) {
    res.status(400).json({ error: "assigned_agent_id is required" });
    return;
  }
  const db = getDb();
  db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE id = ?").run(Number(assigned_agent_id), propertyId);
  res.json({ ok: true });
});
agencyRouter.put("/settings", requireRole("agency"), (req, res) => {
  const {
    agency_name,
    trading_as,
    ppra_ffc_number,
    ppra_ffc_expiry,
    vat_number,
    trust_bank_name,
    trust_account_number,
    default_commission_pct,
    default_escalation_pct,
    default_auto_approve_limit,
    headquarters,
    principal_email
  } = req.body;
  const agencyId = req.currentUser.agency_id || 1;
  const db = getDb();
  db.prepare(`
    UPDATE agency_settings
    SET agency_name = COALESCE(?, agency_name),
        trading_as = COALESCE(?, trading_as),
        ppra_ffc_number = COALESCE(?, ppra_ffc_number),
        ppra_ffc_expiry = COALESCE(?, ppra_ffc_expiry),
        vat_number = COALESCE(?, vat_number),
        trust_bank_name = COALESCE(?, trust_bank_name),
        trust_account_number = COALESCE(?, trust_account_number),
        default_commission_pct = COALESCE(?, default_commission_pct),
        default_escalation_pct = COALESCE(?, default_escalation_pct),
        default_auto_approve_limit = COALESCE(?, default_auto_approve_limit),
        headquarters = COALESCE(?, headquarters),
        principal_email = COALESCE(?, principal_email),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    agency_name !== void 0 ? String(agency_name) : null,
    trading_as !== void 0 ? String(trading_as) : null,
    ppra_ffc_number !== void 0 ? String(ppra_ffc_number) : null,
    ppra_ffc_expiry !== void 0 ? String(ppra_ffc_expiry) : null,
    vat_number !== void 0 ? String(vat_number) : null,
    trust_bank_name !== void 0 ? String(trust_bank_name) : null,
    trust_account_number !== void 0 ? String(trust_account_number) : null,
    default_commission_pct !== void 0 ? Number(default_commission_pct) : null,
    default_escalation_pct !== void 0 ? Number(default_escalation_pct) : null,
    default_auto_approve_limit !== void 0 ? Number(default_auto_approve_limit) : null,
    headquarters !== void 0 ? String(headquarters) : null,
    principal_email !== void 0 ? String(principal_email) : null,
    agencyId
  );
  res.json({ ok: true });
});
agencyRouter.get("/agents/:id/summary", requireRole("agency"), (req, res) => {
  const agentId = Number(req.params.id);
  const db = getDb();
  const agent = db.prepare(`
    SELECT id, name, email, phone, id_or_reg_number AS ffc_number, avatar_initials,
           entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date
    FROM users
    WHERE id = ? AND role = 'agent'
  `).get(agentId);
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }
  const properties = db.prepare(`
    SELECT p.id, p.name, p.suburb, p.city, p.province, p.commission_pct,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id) AS total_units,
           (SELECT COUNT(*) FROM units u WHERE u.property_id = p.id AND u.status = 'Occupied') AS occupied_units,
           (SELECT COALESCE(SUM(l.monthly_rent), 0) FROM leases l JOIN units u ON u.id = l.unit_id WHERE u.property_id = p.id AND l.status != 'Ended') AS rent_roll
    FROM properties p
    JOIN users ld ON ld.id = p.landlord_id
    WHERE p.assigned_agent_id = ?
    ORDER BY p.name ASC
  `).all(agentId);
  const unitTotals = properties.reduce(
    (acc, p) => {
      acc.totalUnits += Number(p.total_units || 0);
      acc.occupiedUnits += Number(p.occupied_units || 0);
      acc.rentRoll += Number(p.rent_roll || 0);
      acc.grossComm += Number(p.rent_roll || 0) * (Number(p.commission_pct || 8) / 100);
      return acc;
    },
    { totalUnits: 0, occupiedUnits: 0, rentRoll: 0, grossComm: 0 }
  );
  const mtdFin = db.prepare(`
    SELECT COALESCE(SUM(i.total_amount), 0) AS billed,
           COALESCE(SUM(i.amount_paid), 0) AS collected
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE p.assigned_agent_id = ? AND i.billing_period = '2026-12'
  `).get(agentId);
  const arrearsRow = db.prepare(`
    SELECT COALESCE(SUM(i.total_amount - i.amount_paid), 0) AS arrears,
           COUNT(*) AS overdue_count
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE p.assigned_agent_id = ? AND i.status IN ('Overdue', 'Partially Paid') AND (i.total_amount - i.amount_paid) > 0
  `).get(agentId);
  const pipeline = {
    activeLeads: Number(db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.status NOT IN ('Converted', 'Cold / Lost')
        AND (pp.assigned_agent_id = ? OR EXISTS (SELECT 1 FROM property_viewings pv JOIN properties vp ON vp.id = pv.property_id WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?))
    `).get(agentId, agentId).c),
    hotLeads: Number(db.prepare(`
      SELECT COUNT(DISTINCT ld.id) AS c FROM leads ld
      LEFT JOIN units pu ON pu.id = ld.preferred_unit_id
      LEFT JOIN properties pp ON pp.id = pu.property_id
      WHERE ld.temperature = 'Hot' AND ld.status != 'Cold / Lost'
        AND (pp.assigned_agent_id = ? OR EXISTS (SELECT 1 FROM property_viewings pv JOIN properties vp ON vp.id = pv.property_id WHERE pv.lead_id = ld.id AND vp.assigned_agent_id = ?))
    `).get(agentId, agentId).c),
    completedViewings: Number(db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Attended'").get(agentId).c),
    upcomingViewings: Number(db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Scheduled'").get(agentId).c),
    activeApplications: Number(db.prepare("SELECT COUNT(*) AS c FROM applications a JOIN units u ON u.id = a.unit_id JOIN properties p ON p.id = u.property_id WHERE p.assigned_agent_id = ? AND a.stage NOT IN ('Onboarded', 'Declined')").get(agentId).c),
    openMaintenance: Number(db.prepare("SELECT COUNT(*) AS c FROM maintenance_tickets mt JOIN units u ON u.id = mt.unit_id JOIN properties p ON p.id = u.property_id WHERE p.assigned_agent_id = ? AND mt.status != 'Completed'").get(agentId).c)
  };
  const recentViewings = db.prepare(`
    SELECT pv.id, pv.viewing_date, pv.status, pv.interest_level, pv.feedback,
           COALESCE(ld.full_name, pv.prospect_name) AS prospect_name,
           p.name AS property_name, un.unit_number
    FROM property_viewings pv
    LEFT JOIN leads ld ON ld.id = pv.lead_id
    JOIN properties p ON p.id = pv.property_id
    LEFT JOIN units un ON un.id = pv.unit_id
    WHERE p.assigned_agent_id = ?
    ORDER BY pv.viewing_date DESC
    LIMIT 5
  `).all(agentId);
  const recentWorkLogs = db.prepare(`
    SELECT w.id, w.work_type, w.title, w.outcome, w.hours_spent, w.work_date, w.featured,
           p.name AS property_name
    FROM agent_work_logs w
    LEFT JOIN properties p ON p.id = w.property_id
    WHERE w.agent_id = ? OR p.assigned_agent_id = ?
    ORDER BY w.work_date DESC, w.id DESC
    LIMIT 5
  `).all(agentId, agentId);
  const splitPct = Number(agent.agent_split_pct || 60);
  const target = Number(agent.monthly_target || 1e4);
  const grossComm = Math.round(unitTotals.grossComm * 100) / 100;
  const agentPayout = Math.round(grossComm * (splitPct / 100) * 100) / 100;
  const agencyRetained = Math.round((grossComm - agentPayout) * 100) / 100;
  res.json({
    agent,
    kpis: {
      propertyCount: properties.length,
      totalUnits: unitTotals.totalUnits,
      occupiedUnits: unitTotals.occupiedUnits,
      occupancyRate: unitTotals.totalUnits > 0 ? Math.round(unitTotals.occupiedUnits / unitTotals.totalUnits * 100) : 0,
      managedRentRoll: Math.round(unitTotals.rentRoll * 100) / 100,
      decBilled: Math.round(mtdFin.billed * 100) / 100,
      decCollected: Math.round(mtdFin.collected * 100) / 100,
      collectionRate: mtdFin.billed > 0 ? Math.round(mtdFin.collected / mtdFin.billed * 100) : 0,
      arrearsTotal: Math.round(arrearsRow.arrears * 100) / 100,
      overdueCount: arrearsRow.overdue_count,
      grossMonthlyCommission: grossComm,
      agentPayout,
      agencyRetained,
      targetAttainmentPct: target > 0 ? Math.round(grossComm / target * 100) : 0
    },
    pipeline,
    properties,
    recentViewings,
    recentWorkLogs
  });
});
agencyRouter.get("/invitations", requireRole("agency"), (req, res) => {
  const agencyId = req.currentUser.agency_id || 1;
  const db = getDb();
  const invitations = db.prepare(`
    SELECT ai.*, s.trading_as
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.agency_id = ?
    ORDER BY ai.created_at DESC, ai.id DESC
  `).all(agencyId);
  res.json({ invitations });
});
agencyRouter.post("/invitations", requireRole("agency"), (req, res) => {
  const user = req.currentUser;
  const agencyId = user.agency_id || 1;
  const { agent_name, agent_email, branch, agent_split_pct, monthly_target } = req.body;
  if (!agent_name?.trim() || !agent_email?.trim()) {
    res.status(400).json({ error: "Agent full name and email address are required" });
    return;
  }
  const cleanEmail = agent_email.trim().toLowerCase();
  const db = getDb();
  const existingUser = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = ?").get(cleanEmail);
  if (existingUser) {
    res.status(409).json({ error: `An account with ${cleanEmail} already exists (${existingUser.name}).` });
    return;
  }
  const agency = db.prepare("SELECT trading_as, headquarters FROM agency_settings WHERE id = ?").get(agencyId);
  const agencyName = agency?.trading_as || user.entity_name || "PropPulse SA";
  const token = crypto.randomBytes(10).toString("hex");
  const result = db.prepare(`
    INSERT INTO agent_invitations (
      token, agency_id, invited_by_user_id, invited_by_name, agent_name, agent_email,
      branch, agent_split_pct, monthly_target, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `).run(
    token,
    agencyId,
    user.id,
    user.name,
    agent_name.trim(),
    cleanEmail,
    String(branch || user.branch || "Main Branch").trim(),
    Number(agent_split_pct || 60),
    Number(monthly_target || 15e3)
  );
  const invitation = db.prepare("SELECT * FROM agent_invitations WHERE id = ?").get(Number(result.lastInsertRowid));
  logAgencyActivity(
    agencyId,
    user,
    "Team & Invites",
    `Invited New Agent: ${agent_name.trim()}`,
    `Sent sign-up invitation to ${cleanEmail} (${String(branch || user.branch || "Main Branch")} Branch, ${Number(agent_split_pct || 60)}% split).`
  );
  res.status(201).json({
    invitation,
    agencyName,
    invitePath: `/?agentInvite=${token}`
  });
});
agencyRouter.delete("/invitations/:id", requireRole("agency"), (req, res) => {
  const agencyId = req.currentUser.agency_id || 1;
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare(`
    UPDATE agent_invitations
    SET status = 'Revoked'
    WHERE id = ? AND agency_id = ? AND status = 'Pending'
  `).run(id, agencyId);
  res.json({ ok: true });
});
agencyRouter.get("/activity", requireRole("agency"), (req, res) => {
  const agencyId = req.currentUser.agency_id || 1;
  const db = getDb();
  const logs = db.prepare(`
    SELECT * FROM activity_logs
    WHERE agency_id = ?
    ORDER BY created_at DESC, id DESC
    LIMIT 30
  `).all(agencyId);
  res.json({ logs });
});

// server/routes/work.ts
import { Router as Router12 } from "express";
var workRouter = Router12();
workRouter.get("/", requireRole("agent", "agency", "landlord"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let where = "";
  const params = [];
  if (user.role === "landlord") {
    where = "WHERE w.visible_to_landlord = 1 AND p.landlord_id = ?";
    params.push(user.id);
  } else if (user.role === "agent") {
    where = "WHERE (w.agent_id = ? OR p.assigned_agent_id = ?)";
    params.push(user.id, user.id);
  } else if (user.role === "agency") {
    where = "WHERE COALESCE(ag.agency_id, p.agency_id, 1) = ?";
    params.push(user.agency_id || 1);
  }
  const sql = `
    SELECT w.*,
           p.name AS property_name, p.suburb, p.city, p.landlord_id,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity,
           un.unit_number
    FROM agent_work_logs w
    LEFT JOIN users ag ON ag.id = w.agent_id
    LEFT JOIN properties p ON p.id = w.property_id
    LEFT JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN units un ON un.id = w.unit_id
    ${where}
    ORDER BY w.work_date DESC, w.id DESC
  `;
  const logs = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const totalEntries = logs.length;
  const totalHours = Math.round(logs.reduce((s, l) => s + Number(l.hours_spent || 0), 0) * 10) / 10;
  const featuredCount = logs.filter((l) => Number(l.featured) === 1).length;
  const sharedWithLandlords = logs.filter((l) => Number(l.visible_to_landlord) === 1).length;
  const aid = user.agency_id || 1;
  const completedViewings = user.role === "agent" ? Number(db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.assigned_agent_id = ? AND pv.status = 'Attended'").get(user.id).c) : Number(db.prepare("SELECT COUNT(*) AS c FROM property_viewings pv JOIN properties p ON p.id = pv.property_id WHERE p.agency_id = ? AND pv.status = 'Attended'").get(aid).c);
  const activeLeases = user.role === "agent" ? Number(db.prepare("SELECT COUNT(*) AS c FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.assigned_agent_id = ? AND l.status != 'Ended'").get(user.id).c) : Number(db.prepare("SELECT COUNT(*) AS c FROM leases l JOIN units un ON un.id = l.unit_id JOIN properties p ON p.id = un.property_id WHERE p.agency_id = ? AND l.status != 'Ended'").get(aid).c);
  const publishedPosts = user.role === "agent" ? Number(db.prepare("SELECT COUNT(*) AS c FROM marketing_posts mp JOIN properties p ON p.id = mp.property_id WHERE p.assigned_agent_id = ? AND mp.status = 'Published'").get(user.id).c) : Number(db.prepare("SELECT COUNT(*) AS c FROM marketing_posts mp JOIN properties p ON p.id = mp.property_id WHERE p.agency_id = ? AND mp.status = 'Published'").get(aid).c);
  res.json({
    logs,
    stats: {
      totalEntries,
      totalHours,
      featuredCount,
      sharedWithLandlords,
      completedViewings,
      activeLeases,
      publishedPosts
    }
  });
});
workRouter.post("/", requireRole("agent", "agency"), (req, res) => {
  const {
    property_id,
    unit_id,
    work_type,
    title,
    description,
    outcome,
    hours_spent,
    work_date,
    visible_to_landlord,
    featured
  } = req.body;
  if (!title || !description) {
    res.status(400).json({ error: "Work title and description are required" });
    return;
  }
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO agent_work_logs (
      agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome,
      hours_spent, work_date, visible_to_landlord, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.currentUser.id,
    req.currentUser.name,
    property_id ? Number(property_id) : null,
    unit_id ? Number(unit_id) : null,
    String(work_type || "Property Viewing"),
    String(title),
    String(description),
    String(outcome || ""),
    Number(hours_spent || 1),
    String(work_date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
    visible_to_landlord === false ? 0 : 1,
    featured ? 1 : 0
  );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
workRouter.put("/:id", requireRole("agent", "agency"), (req, res) => {
  const id = Number(req.params.id);
  const { title, description, outcome, hours_spent, work_date, work_type, visible_to_landlord, featured } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE agent_work_logs
    SET title = COALESCE(?, title),
        description = COALESCE(?, description),
        outcome = COALESCE(?, outcome),
        hours_spent = COALESCE(?, hours_spent),
        work_date = COALESCE(?, work_date),
        work_type = COALESCE(?, work_type),
        visible_to_landlord = COALESCE(?, visible_to_landlord),
        featured = COALESCE(?, featured)
    WHERE id = ?
  `).run(
    title !== void 0 ? String(title) : null,
    description !== void 0 ? String(description) : null,
    outcome !== void 0 ? String(outcome) : null,
    hours_spent !== void 0 ? Number(hours_spent) : null,
    work_date !== void 0 ? String(work_date) : null,
    work_type !== void 0 ? String(work_type) : null,
    visible_to_landlord !== void 0 ? visible_to_landlord ? 1 : 0 : null,
    featured !== void 0 ? featured ? 1 : 0 : null,
    id
  );
  res.json({ ok: true });
});
workRouter.delete("/:id", requireRole("agent", "agency"), (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare("DELETE FROM agent_work_logs WHERE id = ?").run(id);
  res.json({ ok: true });
});

// server/routes/shareLinks.ts
import crypto2 from "node:crypto";
import { Router as Router13 } from "express";
var shareLinksRouter = Router13();
var DEFAULT_REQUIRED_DOCS = [
  "Certified South African ID / Passport",
  "3 Months Latest Bank Statements",
  "3 Months Latest Payslips / Proof of Income",
  "Proof of Current Residential Address (FICA)",
  "Signed TPN Credit Check Consent Form"
];
function parseDocsJson(raw) {
  try {
    const parsed = JSON.parse(String(raw || "[]"));
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((d) => String(d).trim()).filter(Boolean);
    }
  } catch {
  }
  return [...DEFAULT_REQUIRED_DOCS];
}
shareLinksRouter.get("/", attachUser, requireRole("agent"), (req, res) => {
  const user = req.currentUser;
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
    ${user.role === "agent" ? "WHERE p.assigned_agent_id = ? OR sl.created_by_agent_id = ?" : ""}
    ORDER BY sl.created_at DESC, sl.id DESC
  `;
  const rows = user.role === "agent" ? db.prepare(sql).all(user.id, user.id) : db.prepare(sql).all();
  const links = rows.map((r) => ({
    ...r,
    required_docs: parseDocsJson(r.required_docs_json)
  }));
  res.json({ links, defaultRequiredDocs: DEFAULT_REQUIRED_DOCS });
});
shareLinksRouter.post("/", attachUser, requireRole("agent"), (req, res) => {
  const {
    property_id,
    unit_id,
    recipient_name,
    recipient_email,
    recipient_phone,
    custom_message,
    required_docs
  } = req.body;
  if (!property_id) {
    res.status(400).json({ error: "Property is required to generate a share link" });
    return;
  }
  const db = getDb();
  const prop = db.prepare("SELECT id, name FROM properties WHERE id = ?").get(Number(property_id));
  if (!prop) {
    res.status(404).json({ error: "Property not found" });
    return;
  }
  const cleanedDocs = Array.isArray(required_docs) && required_docs.length > 0 ? required_docs.map((d) => String(d).trim()).filter(Boolean) : [...DEFAULT_REQUIRED_DOCS];
  const token = `pp-${crypto2.randomBytes(4).toString("hex")}`;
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
    req.currentUser.id,
    req.currentUser.name,
    String(recipient_name || "").trim(),
    String(recipient_email || "").trim(),
    String(recipient_phone || "").trim(),
    String(custom_message || "").trim(),
    JSON.stringify(cleanedDocs)
  );
  res.status(201).json({
    id: Number(result.lastInsertRowid),
    token,
    invitePath: `/?invite=${token}`,
    required_docs: cleanedDocs
  });
});
shareLinksRouter.get("/public/:token", (req, res) => {
  const token = String(req.params.token || "").trim();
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
  `).get(token);
  if (!link) {
    res.status(404).json({ error: "This property invite link is invalid or has expired." });
    return;
  }
  if (!userIdParam) {
    db.prepare("UPDATE property_share_links SET clicks_count = clicks_count + 1 WHERE id = ?").run(Number(link.id));
  }
  const requiredDocs = parseDocsJson(link.required_docs_json);
  const units = db.prepare(`
    SELECT id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
           market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    FROM units
    WHERE property_id = ?
    ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, id ASC
  `).all(Number(link.property_id), link.unit_id ? Number(link.unit_id) : -1);
  const featuredUnit = units[0] || null;
  let account = null;
  let leadId = null;
  let submissions = [];
  if (userIdParam && Number.isInteger(userIdParam)) {
    const userRow = db.prepare("SELECT id, name, email, phone, role, employer_or_business, monthly_net_income FROM users WHERE id = ?").get(userIdParam);
    if (userRow) {
      account = userRow;
      submissions = db.prepare(`
        SELECT id, doc_name, file_name, notes, status, submitted_at, lead_id
        FROM prospect_doc_submissions
        WHERE share_link_id = ? AND user_id = ?
        ORDER BY submitted_at ASC
      `).all(Number(link.id), userIdParam);
      const matchedLead = db.prepare("SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1").get(String(userRow.email));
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
      agent_phone: String(link.agent_phone || "+27 82 555 0190"),
      agent_email: String(link.agent_email || "annelize@proppulse.co.za"),
      recipient_name: String(link.recipient_name || ""),
      recipient_email: String(link.recipient_email || ""),
      recipient_phone: String(link.recipient_phone || ""),
      custom_message: String(link.custom_message || ""),
      required_docs: requiredDocs
    },
    preview: {
      property_name: String(link.property_name),
      category: String(link.category),
      suburb: String(link.suburb),
      city: String(link.city),
      province: String(link.province),
      featured_unit: featuredUnit ? {
        id: Number(featuredUnit.id),
        unit_number: String(featuredUnit.unit_number),
        unit_type: String(featuredUnit.unit_type),
        bedrooms: Number(featuredUnit.bedrooms),
        bathrooms: Number(featuredUnit.bathrooms),
        parking_bays: Number(featuredUnit.parking_bays),
        size_sqm: Number(featuredUnit.size_sqm),
        market_rent: Number(featuredUnit.market_rent),
        status: String(featuredUnit.status),
        listing_headline: String(featuredUnit.listing_headline || "")
      } : null,
      unit_count: units.length
    },
    account,
    leadId,
    submissions,
    checklistProgress: {
      submittedCount,
      totalRequired: requiredDocs.length,
      accessGranted
    },
    fullPropertyDetails: accessGranted ? {
      street_address: String(link.street_address),
      suburb: String(link.suburb),
      city: String(link.city),
      province: String(link.province),
      body_corporate_name: String(link.body_corporate_name || "Freehold / Direct"),
      monthly_levy_estimate: Number(link.monthly_levy_estimate || 0),
      access_notes: String(link.access_notes || "Viewing by appointment with your PropPulse SA agent."),
      landlord_display: String(link.landlord_entity || link.landlord_name || "Verified Owner"),
      units
    } : null
  });
});
shareLinksRouter.post("/public/:token/register", (req, res) => {
  const token = String(req.params.token || "").trim();
  const {
    full_name,
    email,
    phone,
    password,
    id_number,
    employer_name,
    monthly_net_income,
    desired_move_in
  } = req.body;
  if (!full_name || !email || !phone) {
    res.status(400).json({ error: "Full name, email address, and phone number are required to create an account." });
    return;
  }
  const db = getDb();
  const link = db.prepare(`
    SELECT sl.*, p.name AS property_name, p.suburb, un.id AS resolved_unit_id, un.market_rent
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    LEFT JOIN units un ON un.id = COALESCE(sl.unit_id, (SELECT id FROM units WHERE property_id = sl.property_id ORDER BY CASE WHEN status != 'Occupied' THEN 1 ELSE 2 END LIMIT 1))
    WHERE sl.token = ?
  `).get(token);
  if (!link) {
    res.status(404).json({ error: "Property invite link not found." });
    return;
  }
  const cleanName = String(full_name).trim();
  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPhone = String(phone).trim();
  const cleanPassword = String(password || "prospect123").trim() || "prospect123";
  const netIncome = Number(monthly_net_income || 0);
  const existingUser = db.prepare("SELECT id, name, email, phone, role FROM users WHERE LOWER(email) = LOWER(?)").get(cleanEmail);
  let userId;
  let userRecord;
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
      cleanPhone,
      cleanPhone,
      String(id_number || ""),
      String(id_number || ""),
      String(employer_name || ""),
      String(employer_name || ""),
      netIncome,
      netIncome,
      userId
    );
    userRecord = { ...existingUser, phone: cleanPhone };
  } else {
    const parts = cleanName.split(/\s+/);
    const initials = parts.map((p) => p[0] || "").join("").slice(0, 2).toUpperCase() || "PR";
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
      String(id_number || ""),
      initials,
      String(employer_name || ""),
      netIncome
    );
    userId = Number(createdUser.lastInsertRowid);
    userRecord = { id: userId, name: cleanName, email: cleanEmail, phone: cleanPhone, role: "tenant" };
  }
  const requiredDocs = parseDocsJson(link.required_docs_json);
  const existingLead = db.prepare("SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1").get(cleanEmail);
  let leadId;
  const rent = Number(link.market_rent || 18e3);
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
      String(link.suburb || ""),
      String(desired_move_in || "2027-01-01"),
      targetUnitId,
      leadNote
    );
    leadId = Number(createdLead.lastInsertRowid);
  }
  db.prepare("UPDATE property_share_links SET registrations_count = registrations_count + 1 WHERE id = ?").run(Number(link.id));
  res.status(201).json({
    ok: true,
    user: userRecord,
    leadId,
    requiredDocs
  });
});
shareLinksRouter.post("/public/:token/submit-doc", (req, res) => {
  const token = String(req.params.token || "").trim();
  const { user_id, doc_name, file_name, notes } = req.body;
  if (!user_id || !doc_name) {
    res.status(400).json({ error: "Account user_id and document name are required." });
    return;
  }
  const db = getDb();
  const link = db.prepare(`
    SELECT sl.*, p.name AS property_name
    FROM property_share_links sl
    JOIN properties p ON p.id = sl.property_id
    WHERE sl.token = ?
  `).get(token);
  if (!link) {
    res.status(404).json({ error: "Property invite link not found." });
    return;
  }
  const user = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(Number(user_id));
  if (!user) {
    res.status(404).json({ error: "Account not found. Please register first." });
    return;
  }
  const lead = db.prepare("SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1").get(user.email);
  const resolvedFileName = String(file_name || `${String(doc_name).toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`).trim();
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
    String(notes || "").trim()
  );
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Prospect FICA / Access Pack', ?, ?, 'agent_only', ?, 'Uploaded', ?)
  `).run(
    `${user.name} \u2014 ${String(doc_name)}`,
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
  `).all(Number(link.id), user.id);
  const submittedSet = new Set(submissions.map((s) => String(s.doc_name)));
  const submittedCount = requiredDocs.filter((d) => submittedSet.has(d)).length;
  const accessGranted = submittedCount >= requiredDocs.length;
  if (lead && accessGranted) {
    db.prepare(`
      UPDATE leads
      SET temperature = 'Hot',
          status = CASE WHEN status = 'New Lead' THEN 'Contacted' ELSE status END,
          notes = notes || ' | All ' || ? || ' required access documents submitted \u2014 full property access unlocked!'
      WHERE id = ?
    `).run(requiredDocs.length, lead.id);
    db.prepare("UPDATE users SET fica_status = 'Submitted' WHERE id = ?").run(user.id);
  }
  res.json({
    ok: true,
    submittedCount,
    totalRequired: requiredDocs.length,
    accessGranted,
    submissions
  });
});
shareLinksRouter.post("/public/:token/request-viewing", (req, res) => {
  const token = String(req.params.token || "").trim();
  const { user_id, viewing_date, notes } = req.body;
  if (!user_id || !viewing_date) {
    res.status(400).json({ error: "Account and preferred viewing date/time are required." });
    return;
  }
  const db = getDb();
  const link = db.prepare("SELECT * FROM property_share_links WHERE token = ?").get(token);
  if (!link) {
    res.status(404).json({ error: "Property invite link not found." });
    return;
  }
  const requiredDocs = parseDocsJson(link.required_docs_json);
  const submissions = db.prepare("SELECT doc_name FROM prospect_doc_submissions WHERE share_link_id = ? AND user_id = ?").all(Number(link.id), Number(user_id));
  const submittedSet = new Set(submissions.map((s) => s.doc_name));
  if (requiredDocs.filter((d) => submittedSet.has(d)).length < requiredDocs.length) {
    res.status(403).json({ error: "Please complete the required document checklist before requesting a viewing." });
    return;
  }
  const user = db.prepare("SELECT id, name, email, phone FROM users WHERE id = ?").get(Number(user_id));
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const lead = db.prepare("SELECT id FROM leads WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1").get(user.email);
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
    String(link.created_by_name || "Annelize van der Merwe"),
    String(viewing_date).trim(),
    String(notes || "Requested directly after completing document access checklist.")
  );
  if (lead) {
    db.prepare("UPDATE leads SET status = 'Viewing Scheduled', temperature = 'Hot' WHERE id = ?").run(lead.id);
  }
  res.status(201).json({ ok: true, viewingId: Number(pvRes.lastInsertRowid) });
});

// server/routes/agentInvites.ts
import { Router as Router14 } from "express";
var agentInvitesRouter = Router14();
agentInvitesRouter.get("/:token", (req, res) => {
  const token = String(req.params.token || "").trim();
  if (!token) {
    res.status(400).json({ error: "Invitation token is required" });
    return;
  }
  const db = getDb();
  const invite = db.prepare(`
    SELECT ai.*,
           s.agency_name, s.trading_as, s.headquarters, s.principal_email
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.token = ?
  `).get(token);
  if (!invite) {
    res.status(404).json({ error: "This agent invitation link is invalid or has expired." });
    return;
  }
  res.json({
    invitation: {
      id: invite.id,
      token: invite.token,
      agency_id: invite.agency_id,
      agency_name: invite.agency_name || "PropPulse SA",
      trading_as: invite.trading_as || "PropPulse SA",
      headquarters: invite.headquarters || "",
      invited_by_name: invite.invited_by_name,
      agent_name: invite.agent_name,
      agent_email: invite.agent_email,
      branch: invite.branch,
      agent_split_pct: invite.agent_split_pct,
      monthly_target: invite.monthly_target,
      status: invite.status,
      created_at: invite.created_at,
      accepted_at: invite.accepted_at
    }
  });
});
agentInvitesRouter.post("/:token/signup", (req, res) => {
  const token = String(req.params.token || "").trim();
  const { name, phone, ffc_number, ffc_expiry_date, password } = req.body;
  if (!password || password.trim().length < 4) {
    res.status(400).json({ error: "Please choose a password (at least 4 characters)." });
    return;
  }
  const db = getDb();
  const invite = db.prepare(`
    SELECT ai.*, s.trading_as, s.agency_name
    FROM agent_invitations ai
    LEFT JOIN agency_settings s ON s.id = ai.agency_id
    WHERE ai.token = ?
  `).get(token);
  if (!invite) {
    res.status(404).json({ error: "Invitation link not found." });
    return;
  }
  if (invite.status === "Revoked") {
    res.status(410).json({ error: "This agent invitation was revoked by the Agency Principal." });
    return;
  }
  if (invite.status === "Accepted") {
    res.status(409).json({ error: "This invitation has already been used. Please sign in with your agent email and password." });
    return;
  }
  const agentEmail = String(invite.agent_email).trim().toLowerCase();
  const existingUser = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(agentEmail);
  if (existingUser) {
    res.status(409).json({ error: "An account with this email already exists. Please sign in directly." });
    return;
  }
  const resolvedName = (name || String(invite.agent_name)).trim();
  const initials = resolvedName.split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "AG";
  const agencyId = Number(invite.agency_id || 1);
  const entityName = String(invite.trading_as || invite.agency_name || "PropPulse SA");
  const branch = String(invite.branch || "Main Branch");
  const result = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, branch, agent_split_pct, monthly_target, ffc_expiry_date, agency_id
    ) VALUES ('agent', ?, ?, ?, ?, ?, 'Verified', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resolvedName,
    agentEmail,
    password.trim(),
    String(phone || "").trim(),
    String(ffc_number || `FFC-2026-${Math.floor(1e4 + Math.random() * 89999)}`).trim(),
    initials,
    entityName,
    branch,
    Number(invite.agent_split_pct || 60),
    Number(invite.monthly_target || 15e3),
    String(ffc_expiry_date || "2027-12-31").trim(),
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
    agency: {
      id: agencyId,
      trading_as: entityName
    }
  });
});

// server/routes/forms.ts
import { Router as Router15 } from "express";
var formsRouter = Router15();
function extractGoogleDriveId(input) {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const fileMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParam) return idParam[1];
  if (/^[a-zA-Z0-9_-]{12,}$/.test(trimmed)) return trimmed;
  return "";
}
function normalizeDriveFolderUrl(input, folderId) {
  const trimmed = input.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  if (folderId) return `https://drive.google.com/drive/folders/${folderId}`;
  return "https://drive.google.com/drive/my-drive";
}
formsRouter.get("/drive-connections", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const personalConnection = db.prepare(`
    SELECT * FROM google_drive_connections
    WHERE scope = 'personal' AND owner_user_id = ?
    LIMIT 1
  `).get(user.id);
  const agencyConnection = db.prepare(`
    SELECT g.* FROM google_drive_connections g
    JOIN users u ON u.id = g.owner_user_id
    WHERE g.scope = 'agency' AND COALESCE(u.agency_id, 1) = ?
    ORDER BY g.id DESC
    LIMIT 1
  `).get(user.agency_id || 1);
  res.json({
    personalConnection: personalConnection || null,
    agencyConnection: agencyConnection || null
  });
});
formsRouter.put("/drive-connections/personal", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const { account_email, folder_name, folder_url, oauth_client_id, auto_sync } = req.body;
  const rawUrl = String(folder_url || "").trim();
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
    String(folder_name || `${user.name} \u2014 Private Forms`).trim(),
    normalizedUrl,
    folderId,
    String(oauth_client_id || "").trim(),
    auto_sync === false ? 0 : 1
  );
  const saved = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id);
  res.json({ ok: true, connection: saved });
});
formsRouter.delete("/drive-connections/personal", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  db.prepare("DELETE FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").run(user.id);
  res.json({ ok: true });
});
formsRouter.put("/drive-connections/agency", requireRole("agency"), (req, res) => {
  const user = req.currentUser;
  const { account_email, folder_name, folder_url, oauth_client_id, auto_sync } = req.body;
  const rawUrl = String(folder_url || "").trim();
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
    String(folder_name || "PropPulse SA \u2014 Official Agency Forms").trim(),
    normalizedUrl,
    folderId,
    String(oauth_client_id || "").trim(),
    auto_sync === false ? 0 : 1
  );
  const saved = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get();
  res.json({ ok: true, connection: saved });
});
formsRouter.delete("/drive-connections/agency", requireRole("agency"), (_req, res) => {
  const db = getDb();
  db.prepare("DELETE FROM google_drive_connections WHERE scope = 'agency'").run();
  res.json({ ok: true });
});
formsRouter.post("/drive-connections/:scope/sync-all", requireRole("agent"), (req, res) => {
  const scope = String(req.params.scope || "");
  const user = req.currentUser;
  const db = getDb();
  if (scope === "agency") {
    if (user.role !== "agency") {
      res.status(403).json({ error: "Only the Agency Principal can sync the Agency Forms Google Drive." });
      return;
    }
    const conn = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get();
    if (!conn) {
      res.status(400).json({ error: "Connect an Agency Google Drive folder first." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const upd = db.prepare(`
      UPDATE agency_forms
      SET google_drive_url = CASE WHEN google_drive_url = '' THEN ? ELSE google_drive_url END,
          google_drive_file_id = CASE WHEN google_drive_file_id = '' THEN ? ELSE google_drive_file_id END,
          google_drive_synced_at = ?
      WHERE google_drive_synced_at = '' OR google_drive_url = ''
    `).run(String(conn.folder_url), String(conn.folder_id || ""), now);
    db.prepare("UPDATE google_drive_connections SET last_synced_at = ? WHERE id = ?").run(now, Number(conn.id));
    res.json({ ok: true, syncedCount: Number(upd.changes), lastSyncedAt: now });
    return;
  }
  if (scope === "personal") {
    const conn = db.prepare("SELECT * FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id);
    if (!conn) {
      res.status(400).json({ error: "Connect your personal Google Drive folder first." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const upd = db.prepare(`
      UPDATE agent_personal_forms
      SET google_drive_url = CASE WHEN google_drive_url = '' THEN ? ELSE google_drive_url END,
          google_drive_file_id = CASE WHEN google_drive_file_id = '' THEN ? ELSE google_drive_file_id END,
          google_drive_synced_at = ?
      WHERE created_by_agent_id = ? AND (google_drive_synced_at = '' OR google_drive_url = '')
    `).run(String(conn.folder_url), String(conn.folder_id || ""), now, user.id);
    db.prepare("UPDATE google_drive_connections SET last_synced_at = ? WHERE id = ?").run(now, Number(conn.id));
    res.json({ ok: true, syncedCount: Number(upd.changes), lastSyncedAt: now });
    return;
  }
  res.status(400).json({ error: "Invalid sync scope" });
});
formsRouter.get("/personal", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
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
  `).all(user.id);
  const landlords = db.prepare(`
    SELECT id, name, email, phone, entity_name
    FROM users
    WHERE role = 'landlord' AND agency_id = ?
    ORDER BY name ASC
  `).all(user.agency_id || 1);
  const tenants = db.prepare(`
    SELECT id, name, email, phone
    FROM users
    WHERE role = 'tenant' AND agency_id = ?
    ORDER BY name ASC
  `).all(user.agency_id || 1);
  res.json({
    forms,
    landlords,
    tenants,
    ownerName: user.name
  });
});
formsRouter.post("/personal", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const {
    target_user_id,
    title,
    category,
    file_name,
    file_size,
    form_content,
    tags,
    google_drive_url
  } = req.body;
  if (!target_user_id || !title || !String(title).trim()) {
    res.status(400).json({ error: "Target tenant/landlord and form title are required." });
    return;
  }
  const db = getDb();
  const targetUser = db.prepare("SELECT id, role, name FROM users WHERE id = ? AND role IN ('tenant', 'landlord')").get(Number(target_user_id));
  if (!targetUser) {
    res.status(404).json({ error: "Selected tenant or landlord was not found." });
    return;
  }
  const cleanTitle = String(title).trim();
  const resolvedFileName = String(file_name || "").trim() || `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`;
  let driveUrl = String(google_drive_url || "").trim();
  let driveFileId = extractGoogleDriveId(driveUrl);
  let syncedAt = driveUrl ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ") : "";
  if (!driveUrl) {
    const personalConn = db.prepare("SELECT folder_url, folder_id, auto_sync FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id);
    if (personalConn && personalConn.auto_sync === 1) {
      driveUrl = personalConn.folder_url;
      driveFileId = personalConn.folder_id || "";
      syncedAt = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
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
    String(category || "Personal Form").trim(),
    resolvedFileName,
    String(file_size || "120 KB").trim(),
    String(form_content || "").trim(),
    String(tags || "").trim(),
    driveUrl,
    driveFileId,
    syncedAt
  );
  res.status(201).json({
    id: Number(result.lastInsertRowid),
    target_role: targetUser.role,
    target_user_name: targetUser.name,
    google_drive_url: driveUrl
  });
});
formsRouter.put("/personal/:id/drive-link", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const formId = Number(req.params.id);
  const { google_drive_url } = req.body;
  const db = getDb();
  const existing = db.prepare("SELECT id FROM agent_personal_forms WHERE id = ? AND created_by_agent_id = ?").get(formId, user.id);
  if (!existing) {
    res.status(404).json({ error: "Personal form not found or access denied." });
    return;
  }
  let resolvedUrl = String(google_drive_url || "").trim();
  if (!resolvedUrl) {
    const conn = db.prepare("SELECT folder_url FROM google_drive_connections WHERE scope = 'personal' AND owner_user_id = ?").get(user.id);
    resolvedUrl = conn?.folder_url || "";
  }
  const fileId = extractGoogleDriveId(resolvedUrl);
  const syncedAt = resolvedUrl ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ") : "";
  db.prepare(`
    UPDATE agent_personal_forms
    SET google_drive_url = ?, google_drive_file_id = ?, google_drive_synced_at = ?
    WHERE id = ? AND created_by_agent_id = ?
  `).run(resolvedUrl, fileId, syncedAt, formId, user.id);
  res.json({ ok: true, google_drive_url: resolvedUrl, google_drive_file_id: fileId, google_drive_synced_at: syncedAt });
});
formsRouter.delete("/personal/:id", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const formId = Number(req.params.id);
  const db = getDb();
  const result = db.prepare("DELETE FROM agent_personal_forms WHERE id = ? AND created_by_agent_id = ?").run(formId, user.id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: "Personal form not found or you do not have access to it." });
    return;
  }
  res.json({ ok: true });
});
formsRouter.get("/agency", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const forms = db.prepare(`
    SELECT *
    FROM agency_forms
    WHERE agency_id = ?
    ORDER BY is_mandatory DESC, created_at DESC, id DESC
  `).all(user.agency_id || 1);
  res.json({ forms });
});
formsRouter.post("/agency", requireRole("agency"), (req, res) => {
  const user = req.currentUser;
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
    google_drive_url
  } = req.body;
  if (!title || !String(title).trim()) {
    res.status(400).json({ error: "Agency form title is required." });
    return;
  }
  const db = getDb();
  const cleanTitle = String(title).trim();
  const resolvedFileName = String(file_name || "").trim() || `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`;
  let driveUrl = String(google_drive_url || "").trim();
  let driveFileId = extractGoogleDriveId(driveUrl);
  let syncedAt = driveUrl ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ") : "";
  if (!driveUrl) {
    const agencyConn = db.prepare("SELECT folder_url, folder_id, auto_sync FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get();
    if (agencyConn && agencyConn.auto_sync === 1) {
      driveUrl = agencyConn.folder_url;
      driveFileId = agencyConn.folder_id || "";
      syncedAt = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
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
    String(category || "Lease & Mandate").trim(),
    String(audience || "All Agents").trim(),
    String(version || "v1.0").trim(),
    resolvedFileName,
    String(file_size || "185 KB").trim(),
    String(description || "").trim(),
    String(form_content || "").trim(),
    is_mandatory ? 1 : 0,
    driveUrl,
    driveFileId,
    syncedAt
  );
  res.status(201).json({ id: Number(result.lastInsertRowid), google_drive_url: driveUrl });
});
formsRouter.put("/agency/:id/drive-link", requireRole("agency"), (req, res) => {
  const formId = Number(req.params.id);
  const { google_drive_url } = req.body;
  const db = getDb();
  const existing = db.prepare("SELECT id FROM agency_forms WHERE id = ?").get(formId);
  if (!existing) {
    res.status(404).json({ error: "Agency form not found." });
    return;
  }
  let resolvedUrl = String(google_drive_url || "").trim();
  if (!resolvedUrl) {
    const conn = db.prepare("SELECT folder_url FROM google_drive_connections WHERE scope = 'agency' ORDER BY id DESC LIMIT 1").get();
    resolvedUrl = conn?.folder_url || "";
  }
  const fileId = extractGoogleDriveId(resolvedUrl);
  const syncedAt = resolvedUrl ? (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ") : "";
  db.prepare(`
    UPDATE agency_forms
    SET google_drive_url = ?, google_drive_file_id = ?, google_drive_synced_at = ?
    WHERE id = ?
  `).run(resolvedUrl, fileId, syncedAt, formId);
  res.json({ ok: true, google_drive_url: resolvedUrl, google_drive_file_id: fileId, google_drive_synced_at: syncedAt });
});
formsRouter.post("/agency/:id/download", requireRole("agent"), (req, res) => {
  const formId = Number(req.params.id);
  const db = getDb();
  const form = db.prepare("SELECT * FROM agency_forms WHERE id = ?").get(formId);
  if (!form) {
    res.status(404).json({ error: "Agency form not found." });
    return;
  }
  db.prepare("UPDATE agency_forms SET download_count = download_count + 1 WHERE id = ?").run(formId);
  res.json({ ok: true, form });
});
formsRouter.post("/agency/:id/copy-to-personal", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const formId = Number(req.params.id);
  const { target_user_id, custom_title } = req.body;
  if (!target_user_id) {
    res.status(400).json({ error: "Select a tenant or landlord to attach this personal copy to." });
    return;
  }
  const db = getDb();
  const agencyForm = db.prepare("SELECT * FROM agency_forms WHERE id = ?").get(formId);
  if (!agencyForm) {
    res.status(404).json({ error: "Agency form not found." });
    return;
  }
  const targetUser = db.prepare("SELECT id, role, name FROM users WHERE id = ? AND role IN ('tenant', 'landlord')").get(Number(target_user_id));
  if (!targetUser) {
    res.status(404).json({ error: "Target tenant or landlord not found." });
    return;
  }
  const title = custom_title?.trim() || `${String(agencyForm.title)} \u2014 ${targetUser.name}`;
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
    String(agencyForm.category || "Personal Form"),
    String(agencyForm.file_name || ""),
    String(agencyForm.file_size || "185 KB"),
    String(agencyForm.form_content || agencyForm.description || "")
  );
  db.prepare("UPDATE agency_forms SET download_count = download_count + 1 WHERE id = ?").run(formId);
  res.status(201).json({ id: Number(resInsert.lastInsertRowid) });
});
formsRouter.delete("/agency/:id", requireRole("agency"), (req, res) => {
  const formId = Number(req.params.id);
  const db = getDb();
  const result = db.prepare("DELETE FROM agency_forms WHERE id = ?").run(formId);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: "Agency form not found." });
    return;
  }
  res.json({ ok: true });
});

// server/routes/landlordOnboarding.ts
import { Router as Router16 } from "express";
var landlordOnboardingRouter = Router16();
var REQUIRED_LANDLORD_FORMS = [
  {
    form_key: "letting_mandate",
    form_title: "Signed Residential Letting & Management Mandate (PPRA)",
    description: "Authorizes PropPulse SA to market, vet tenants, collect rental into our Section 54 trust account, and manage your property."
  },
  {
    form_key: "fica_id_trust",
    form_title: "Certified South African ID / Trust Resolution (FICA)",
    description: "Certified copy of owner ID/Passport (and Trust Deed / Company CK resolution if owned by an entity)."
  },
  {
    form_key: "proof_of_ownership",
    form_title: "Proof of Property Ownership / Municipal Rates Account",
    description: "Latest municipal rates & taxes statement or title deed confirming legal ownership of the managed residential property."
  },
  {
    form_key: "bank_verification",
    form_title: "Stamped Bank Account Confirmation Letter",
    description: "Bank-stamped account verification (< 3 months old) required before monthly rental payouts can be disbursed."
  },
  {
    form_key: "tax_vat_confirmation",
    form_title: "SARS Income Tax & POPIA Consent Form",
    description: "Tax reference confirmation and signed POPIA data processing authorization for landlord statements and compliance."
  }
];
function resolveOriginatingAgent(landlordId) {
  const db = getDb();
  const fromProp = db.prepare(`
    SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
    FROM properties p
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE p.landlord_id = ?
    ORDER BY p.id ASC
    LIMIT 1
  `).get(landlordId);
  if (fromProp) return fromProp;
  const fallback = db.prepare(`
    SELECT id, name, email, phone, branch
    FROM users
    WHERE role = 'agent'
    ORDER BY id ASC
    LIMIT 1
  `).get();
  return fallback ? { ...fallback, property_id: null } : null;
}
function ensureLandlordForms(landlordId) {
  const db = getDb();
  const agent = resolveOriginatingAgent(landlordId);
  const agentId = agent?.id ?? null;
  const insert = db.prepare(`
    INSERT OR IGNORE INTO landlord_onboarding_forms (landlord_id, assigned_agent_id, form_key, form_title, description, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `);
  for (const f of REQUIRED_LANDLORD_FORMS) {
    insert.run(landlordId, agentId, f.form_key, f.form_title, f.description);
  }
  if (agentId) {
    db.prepare("UPDATE landlord_onboarding_forms SET assigned_agent_id = ? WHERE landlord_id = ? AND assigned_agent_id IS NULL").run(agentId, landlordId);
  }
  return agentId;
}
function buildSummary(forms) {
  const total = forms.length;
  const submittedCount = forms.filter((f) => f.status === "Submitted" || f.status === "Verified").length;
  const verifiedCount = forms.filter((f) => f.status === "Verified").length;
  const rejectedCount = forms.filter((f) => f.status === "Rejected").length;
  const pendingCount = forms.filter((f) => f.status === "Pending").length;
  const allSubmitted = total > 0 && submittedCount >= total;
  const allVerified = total > 0 && verifiedCount >= total;
  return {
    total,
    submittedCount,
    verifiedCount,
    rejectedCount,
    pendingCount,
    allSubmitted,
    allVerified,
    dashboardUnlocked: allVerified
  };
}
landlordOnboardingRouter.get("/me", requireRole("landlord"), (req, res) => {
  const user = req.currentUser;
  ensureLandlordForms(user.id);
  const db = getDb();
  const forms = db.prepare(`
    SELECT * FROM landlord_onboarding_forms
    WHERE landlord_id = ?
    ORDER BY id ASC
  `).all(user.id);
  const assignedAgent = resolveOriginatingAgent(user.id);
  res.json({
    forms,
    summary: buildSummary(forms),
    assignedAgent: assignedAgent ? {
      id: assignedAgent.id,
      name: assignedAgent.name,
      email: assignedAgent.email,
      phone: assignedAgent.phone,
      branch: assignedAgent.branch
    } : null
  });
});
landlordOnboardingRouter.post("/me/submit", requireRole("landlord"), (req, res) => {
  const user = req.currentUser;
  const { form_id, file_name, reference_note } = req.body;
  if (!form_id) {
    res.status(400).json({ error: "form_id is required" });
    return;
  }
  const agent = resolveOriginatingAgent(user.id);
  ensureLandlordForms(user.id);
  const db = getDb();
  const existing = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE id = ? AND landlord_id = ?").get(Number(form_id), user.id);
  if (!existing) {
    res.status(404).json({ error: "Onboarding form not found" });
    return;
  }
  const resolvedFileName = String(file_name || "").trim() || `${String(existing.form_key)}_${user.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`;
  db.prepare(`
    UPDATE landlord_onboarding_forms
    SET assigned_agent_id = COALESCE(assigned_agent_id, ?),
        file_name = ?,
        reference_note = ?,
        status = 'Submitted',
        rejection_reason = '',
        submitted_at = datetime('now')
    WHERE id = ? AND landlord_id = ?
  `).run(agent?.id ?? null, resolvedFileName, String(reference_note || "").trim(), Number(form_id), user.id);
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Landlord Onboarding FICA', ?, ?, 'both', ?, 'Uploaded', ?)
  `).run(
    `${user.name} \u2014 ${String(existing.form_title)}`,
    agent?.property_id ?? null,
    user.id,
    resolvedFileName,
    `Submitted by landlord ${user.name} (${user.email}) and routed to assigned agent ${agent?.name || "Managing Agent"} for verification & acceptance.`
  );
  db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, 0, 1)
  `).run(
    `Landlord Verification Submitted \u2014 ${user.name}`,
    user.id,
    user.id,
    agent?.property_id ?? null,
    `${user.name} submitted "${String(existing.form_title)}" (${resolvedFileName}) for your verification and acceptance. Open Landlords & Tenants to review and accept.`
  );
  const forms = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC").all(user.id);
  res.json({
    ok: true,
    forms,
    summary: buildSummary(forms),
    routedToAgent: agent ? { id: agent.id, name: agent.name } : null
  });
});
landlordOnboardingRouter.get("/all", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  const landlords = user.role === "agent" ? db.prepare(`
          SELECT DISTINCT u.id, u.name, u.email, u.phone, u.entity_name, u.fica_status
          FROM users u
          LEFT JOIN properties p ON p.landlord_id = u.id
          LEFT JOIN landlord_onboarding_forms lof ON lof.landlord_id = u.id
          WHERE u.role = 'landlord'
            AND (p.assigned_agent_id = ? OR lof.assigned_agent_id = ?)
          ORDER BY u.name ASC
        `).all(user.id, user.id) : db.prepare(`
          SELECT id, name, email, phone, entity_name, fica_status
          FROM users
          WHERE role = 'landlord' AND agency_id = ?
          ORDER BY name ASC
        `).all(user.agency_id || 1);
  const items = landlords.map((ll) => {
    const llId = Number(ll.id);
    ensureLandlordForms(llId);
    const assignedAgent = resolveOriginatingAgent(llId);
    const forms = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC").all(llId);
    return {
      landlord: ll,
      assignedAgent: assignedAgent ? { id: assignedAgent.id, name: assignedAgent.name, branch: assignedAgent.branch } : null,
      canVerify: user.role === "agent" && assignedAgent?.id === user.id,
      forms,
      summary: buildSummary(forms)
    };
  });
  res.json({ landlords: items });
});
landlordOnboardingRouter.put("/:formId/review", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const formId = Number(req.params.formId);
  const { status, rejection_reason } = req.body;
  if (status !== "Verified" && status !== "Rejected") {
    res.status(400).json({ error: "Status must be 'Verified' or 'Rejected'" });
    return;
  }
  const db = getDb();
  const form = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE id = ?").get(formId);
  if (!form) {
    res.status(404).json({ error: "Landlord onboarding form not found" });
    return;
  }
  const landlordId = Number(form.landlord_id);
  const assignedAgent = resolveOriginatingAgent(landlordId);
  const targetAgentId = form.assigned_agent_id ? Number(form.assigned_agent_id) : assignedAgent?.id ?? null;
  if (user.role !== "agent" || targetAgentId !== user.id) {
    res.status(403).json({
      error: `Only the assigned agent (${assignedAgent?.name || "Managing Agent"}) who brought in this landlord can verify and accept their forms.`
    });
    return;
  }
  if (status === "Verified") {
    db.prepare(`
      UPDATE landlord_onboarding_forms
      SET status = 'Verified',
          verified_by_name = ?,
          rejection_reason = '',
          verified_at = datetime('now')
      WHERE id = ?
    `).run(user.name, formId);
  } else {
    db.prepare(`
      UPDATE landlord_onboarding_forms
      SET status = 'Rejected',
          verified_by_name = ?,
          rejection_reason = ?,
          verified_at = ''
      WHERE id = ?
    `).run(user.name, String(rejection_reason || "Please re-upload a clear, certified copy.").trim(), formId);
  }
  const forms = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC").all(landlordId);
  const summary = buildSummary(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(landlordId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      "Landlord Verification Accepted \u2014 Dashboard Unlocked",
      landlordId,
      user.id,
      assignedAgent?.property_id ?? null,
      `All 5 required onboarding forms have been verified and accepted by ${user.name}. Your PropPulse SA Landlord Dashboard is now unlocked!`
    );
  }
  res.json({ ok: true, summary });
});
landlordOnboardingRouter.post("/landlord/:landlordId/verify-all-submitted", requireRole("agent"), (req, res) => {
  const user = req.currentUser;
  const landlordId = Number(req.params.landlordId);
  const db = getDb();
  const assignedAgent = resolveOriginatingAgent(landlordId);
  if (user.role !== "agent" || assignedAgent?.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned agent (${assignedAgent?.name || "Managing Agent"}) can verify and accept this landlord's forms.`
    });
    return;
  }
  const upd = db.prepare(`
    UPDATE landlord_onboarding_forms
    SET status = 'Verified',
        verified_by_name = ?,
        rejection_reason = '',
        verified_at = datetime('now')
    WHERE landlord_id = ? AND status = 'Submitted'
  `).run(user.name, landlordId);
  const forms = db.prepare("SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC").all(landlordId);
  const summary = buildSummary(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(landlordId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      "Landlord Verification Accepted \u2014 Dashboard Unlocked",
      landlordId,
      user.id,
      assignedAgent?.property_id ?? null,
      `All 5 required onboarding forms have been verified and accepted by ${user.name}. Your PropPulse SA Landlord Dashboard is now unlocked!`
    );
  }
  res.json({ ok: true, verifiedNow: Number(upd.changes), summary });
});

// server/routes/tenantOnboarding.ts
import { Router as Router17 } from "express";
var tenantOnboardingRouter = Router17();
var REQUIRED_TENANT_FORMS = [
  {
    form_key: "fica_id_passport",
    form_title: "Certified South African ID / Passport (FICA)",
    description: "Certified copy of your SA ID or valid passport & residency permit for FICA tenant verification."
  },
  {
    form_key: "proof_of_income",
    form_title: "Latest 3 Months Payslips & Employment Letter",
    description: "Most recent 3 months payslips and employer confirmation letter verifying monthly net income."
  },
  {
    form_key: "bank_statements",
    form_title: "3 Months Bank-Stamped Statements",
    description: "Official bank-stamped statements (< 3 months old) confirming salary deposits and affordability."
  },
  {
    form_key: "signed_lease_agreement",
    form_title: "Signed Residential Lease & House Rules",
    description: "Countersigned residential lease agreement, deposit schedule, and body corporate / estate conduct rules."
  },
  {
    form_key: "popia_credit_consent",
    form_title: "TPN Credit Check & POPIA Consent Form",
    description: "Signed authorization for TPN credit/rental bureau vetting and POPIA personal data processing."
  }
];
function resolveOriginatingAgentForTenant(tenantId) {
  const db = getDb();
  const fromLease = db.prepare(`
    SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE l.tenant_id = ?
    ORDER BY CASE WHEN l.status != 'Ended' THEN 0 ELSE 1 END, l.id DESC
    LIMIT 1
  `).get(tenantId);
  if (fromLease) return fromLease;
  const tenantRow = db.prepare("SELECT email FROM users WHERE id = ?").get(tenantId);
  if (tenantRow?.email) {
    const fromApp = db.prepare(`
      SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
      WHERE LOWER(a.applicant_email) = LOWER(?)
      ORDER BY a.id DESC
      LIMIT 1
    `).get(tenantRow.email);
    if (fromApp) return fromApp;
  }
  const fallback = db.prepare(`
    SELECT id, name, email, phone, branch
    FROM users
    WHERE role = 'agent'
    ORDER BY id ASC
    LIMIT 1
  `).get();
  return fallback ? { ...fallback, property_id: null } : null;
}
function ensureTenantForms(tenantId) {
  const db = getDb();
  const agent = resolveOriginatingAgentForTenant(tenantId);
  const agentId = agent?.id ?? null;
  const insert = db.prepare(`
    INSERT OR IGNORE INTO tenant_onboarding_forms (tenant_id, assigned_agent_id, form_key, form_title, description, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `);
  for (const f of REQUIRED_TENANT_FORMS) {
    insert.run(tenantId, agentId, f.form_key, f.form_title, f.description);
  }
  if (agentId) {
    db.prepare("UPDATE tenant_onboarding_forms SET assigned_agent_id = ? WHERE tenant_id = ? AND assigned_agent_id IS NULL").run(agentId, tenantId);
  }
  return agentId;
}
function buildSummary2(forms) {
  const total = forms.length;
  const submittedCount = forms.filter((f) => f.status === "Submitted" || f.status === "Verified").length;
  const verifiedCount = forms.filter((f) => f.status === "Verified").length;
  const rejectedCount = forms.filter((f) => f.status === "Rejected").length;
  const pendingCount = forms.filter((f) => f.status === "Pending").length;
  const allSubmitted = total > 0 && submittedCount >= total;
  const allVerified = total > 0 && verifiedCount >= total;
  return {
    total,
    submittedCount,
    verifiedCount,
    rejectedCount,
    pendingCount,
    allSubmitted,
    allVerified,
    dashboardUnlocked: allVerified
  };
}
tenantOnboardingRouter.get("/me", requireRole("tenant"), (req, res) => {
  const user = req.currentUser;
  ensureTenantForms(user.id);
  const db = getDb();
  const forms = db.prepare(`
    SELECT * FROM tenant_onboarding_forms
    WHERE tenant_id = ?
    ORDER BY id ASC
  `).all(user.id);
  const assignedAgent = resolveOriginatingAgentForTenant(user.id);
  res.json({
    forms,
    summary: buildSummary2(forms),
    assignedAgent: assignedAgent ? {
      id: assignedAgent.id,
      name: assignedAgent.name,
      email: assignedAgent.email,
      phone: assignedAgent.phone,
      branch: assignedAgent.branch
    } : null
  });
});
tenantOnboardingRouter.post("/me/submit", requireRole("tenant"), (req, res) => {
  const user = req.currentUser;
  const { form_id, file_name, reference_note } = req.body;
  if (!form_id) {
    res.status(400).json({ error: "form_id is required" });
    return;
  }
  const agent = resolveOriginatingAgentForTenant(user.id);
  ensureTenantForms(user.id);
  const db = getDb();
  const existing = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE id = ? AND tenant_id = ?").get(Number(form_id), user.id);
  if (!existing) {
    res.status(404).json({ error: "Onboarding form not found" });
    return;
  }
  const cleanFile = (file_name || "").trim() || `${String(existing.form_key)}_${user.name.replace(/\s+/g, "_")}.pdf`;
  const cleanNote = (reference_note || "").trim();
  const agentId = agent?.id ?? (existing.assigned_agent_id ? Number(existing.assigned_agent_id) : null);
  db.prepare(`
    UPDATE tenant_onboarding_forms
    SET assigned_agent_id = ?,
        file_name = ?,
        reference_note = ?,
        status = 'Submitted',
        rejection_reason = '',
        submitted_at = datetime('now')
    WHERE id = ?
  `).run(agentId, cleanFile, cleanNote, Number(form_id));
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Tenant Onboarding & FICA', ?, ?, 'both', ?, 'Uploaded', ?)
  `).run(
    `${user.name} \u2014 ${String(existing.form_title)}`,
    agent?.property_id ?? null,
    user.id,
    cleanFile,
    `Tenant Onboarding Submission by ${user.name} (${user.email}) \u2014 Routed to Managing Agent ${agent?.name || "Assigned Agent"}. File: ${cleanFile}${cleanNote ? ` \u2022 Note: ${cleanNote}` : ""}`
  );
  if (agent) {
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 0, 1)
    `).run(
      `Tenant Verification Submitted \u2014 ${user.name}`,
      user.id,
      user.id,
      agent.property_id ?? null,
      `${user.name} submitted "${String(existing.form_title)}" (${cleanFile}) for your verification and acceptance.${cleanNote ? ` Note: ${cleanNote}.` : ""} Open Landlords & Tenants \u2192 Tenants to review and accept.`
    );
  }
  const forms = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC").all(user.id);
  res.json({
    ok: true,
    forms,
    summary: buildSummary2(forms),
    routedToAgent: agent ? { id: agent.id, name: agent.name, email: agent.email, branch: agent.branch } : null
  });
});
tenantOnboardingRouter.get("/all", requireRole("agent", "agency"), (req, res) => {
  const user = req.currentUser;
  const db = getDb();
  let tenants;
  if (user.role === "agent") {
    tenants = db.prepare(`
      SELECT DISTINCT u.id, u.name, u.email, u.phone, u.fica_status, u.avatar_initials,
             u.employer_or_business, u.monthly_net_income
      FROM users u
      WHERE u.role = 'tenant'
        AND (
          EXISTS (
            SELECT 1 FROM leases l
            JOIN units un ON un.id = l.unit_id
            JOIN properties p ON p.id = un.property_id
            WHERE l.tenant_id = u.id AND p.assigned_agent_id = ?
          )
          OR EXISTS (
            SELECT 1 FROM tenant_onboarding_forms tof
            WHERE tof.tenant_id = u.id AND tof.assigned_agent_id = ?
          )
        )
      ORDER BY u.id ASC
    `).all(user.id, user.id);
  } else {
    tenants = db.prepare(`
      SELECT id, name, email, phone, fica_status, avatar_initials, employer_or_business, monthly_net_income
      FROM users
      WHERE role = 'tenant' AND agency_id = ?
      ORDER BY id ASC
    `).all(user.agency_id || 1);
  }
  const items = tenants.map((t) => {
    const tId = Number(t.id);
    ensureTenantForms(tId);
    const assignedAgent = resolveOriginatingAgentForTenant(tId);
    const forms = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC").all(tId);
    const leaseInfo = db.prepare(`
      SELECT p.name || ' \u2014 ' || un.unit_number AS unit_label
      FROM leases l
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE l.tenant_id = ?
      ORDER BY CASE WHEN l.status != 'Ended' THEN 0 ELSE 1 END, l.id DESC
      LIMIT 1
    `).get(tId);
    return {
      tenant: { ...t, unit_label: leaseInfo?.unit_label || "Prospective / Assigned Tenant" },
      assignedAgent: assignedAgent ? { id: assignedAgent.id, name: assignedAgent.name, email: assignedAgent.email, branch: assignedAgent.branch } : null,
      canVerify: user.role === "agent" && assignedAgent?.id === user.id,
      forms,
      summary: buildSummary2(forms)
    };
  });
  res.json({ tenants: items });
});
tenantOnboardingRouter.put("/:formId/review", requireRole("agent", "agency"), (req, res) => {
  const user = req.currentUser;
  const formId = Number(req.params.formId);
  const { decision, rejection_reason } = req.body;
  if (decision !== "Verified" && decision !== "Rejected") {
    res.status(400).json({ error: 'decision must be "Verified" or "Rejected"' });
    return;
  }
  const db = getDb();
  const existing = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE id = ?").get(formId);
  if (!existing) {
    res.status(404).json({ error: "Onboarding form not found" });
    return;
  }
  const tenantId = Number(existing.tenant_id);
  const assignedAgent = resolveOriginatingAgentForTenant(tenantId);
  if (user.role !== "agent" || !assignedAgent || assignedAgent.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned managing agent (${assignedAgent?.name || "Originating Agent"}) can verify and accept this tenant's forms.`
    });
    return;
  }
  if (decision === "Verified") {
    db.prepare(`
      UPDATE tenant_onboarding_forms
      SET status = 'Verified',
          verified_by_name = ?,
          verified_at = datetime('now'),
          rejection_reason = ''
      WHERE id = ?
    `).run(user.name, formId);
  } else {
    db.prepare(`
      UPDATE tenant_onboarding_forms
      SET status = 'Rejected',
          verified_by_name = ?,
          verified_at = datetime('now'),
          rejection_reason = ?
      WHERE id = ?
    `).run(user.name, (rejection_reason || "Document incomplete or illegible \u2014 please re-upload.").trim(), formId);
  }
  const forms = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC").all(tenantId);
  const summary = buildSummary2(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(tenantId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      "Tenant Onboarding Complete \u2014 Dashboard Unlocked",
      tenantId,
      user.id,
      assignedAgent.property_id ?? null,
      `Your managing agent (${user.name}) has verified and accepted all 5 mandatory onboarding & FICA forms. Your Tenant Portal Dashboard is now fully unlocked!`
    );
  }
  res.json({ ok: true, forms, summary });
});
tenantOnboardingRouter.post("/tenant/:tenantId/verify-all-submitted", requireRole("agent", "agency"), (req, res) => {
  const user = req.currentUser;
  const tenantId = Number(req.params.tenantId);
  const db = getDb();
  ensureTenantForms(tenantId);
  const assignedAgent = resolveOriginatingAgentForTenant(tenantId);
  if (user.role !== "agent" || !assignedAgent || assignedAgent.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned managing agent (${assignedAgent?.name || "Originating Agent"}) can verify and accept this tenant's forms.`
    });
    return;
  }
  const info = db.prepare(`
    UPDATE tenant_onboarding_forms
    SET status = 'Verified',
        verified_by_name = ?,
        verified_at = datetime('now'),
        rejection_reason = ''
    WHERE tenant_id = ? AND status = 'Submitted'
  `).run(user.name, tenantId);
  const forms = db.prepare("SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC").all(tenantId);
  const summary = buildSummary2(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(tenantId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      "Tenant Onboarding Complete \u2014 Dashboard Unlocked",
      tenantId,
      user.id,
      assignedAgent.property_id ?? null,
      `Your managing agent (${user.name}) has verified and accepted all 5 mandatory onboarding & FICA forms. Your Tenant Portal Dashboard is now fully unlocked!`
    );
  }
  res.json({ ok: true, verifiedNow: Number(info.changes), forms, summary });
});

// server/app.ts
var dbInitialized = false;
function createApiApp() {
  if (!dbInitialized) {
    initDb();
    dbInitialized = true;
  }
  const app2 = express();
  app2.use(express.json({ limit: "2mb" }));
  app2.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "PropPulse SA", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app2.use("/api/auth", authRouter);
  app2.use("/api/share-links", shareLinksRouter);
  app2.use("/api/agent-invites", agentInvitesRouter);
  app2.use("/api/dashboard", attachUser, dashboardRouter);
  app2.use("/api/properties", attachUser, propertiesRouter);
  app2.use("/api/applications", attachUser, applicationsRouter);
  app2.use("/api/leases", attachUser, leasesRouter);
  app2.use("/api/financials", attachUser, financialsRouter);
  app2.use("/api/maintenance", attachUser, maintenanceRouter);
  app2.use("/api/inspections", attachUser, inspectionsRouter);
  app2.use("/api/communications", attachUser, communicationsRouter);
  app2.use("/api/leads", attachUser, leadsRouter);
  app2.use("/api/agency", attachUser, agencyRouter);
  app2.use("/api/work", attachUser, workRouter);
  app2.use("/api/forms", attachUser, formsRouter);
  app2.use("/api/landlord-onboarding", attachUser, landlordOnboardingRouter);
  app2.use("/api/tenant-onboarding", attachUser, tenantOnboardingRouter);
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  return app2;
}

// server/vercel-entry.ts
var app = createApiApp();
var vercel_entry_default = app;
export {
  vercel_entry_default as default
};
