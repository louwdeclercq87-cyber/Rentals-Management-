import type { DatabaseSync } from 'node:sqlite';

export function createSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('agent', 'landlord', 'tenant')),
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
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      landlord_id INTEGER NOT NULL REFERENCES users(id),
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
  `);
}
