import type { DatabaseSync } from 'node:sqlite';

export function seedDatabase(db: DatabaseSync): void {
  const insertUser = db.prepare(`
    INSERT INTO users (
      role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
      entity_name, tax_reference, bank_name, bank_account_masked, commission_pct, maintenance_auto_approve_limit,
      employer_or_business, monthly_net_income, emergency_contact_name, emergency_contact_phone
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // 1. Managing Agent
  const agentId = Number(insertUser.run(
    'agent', 'Annelize van der Merwe', 'annelize@proppulse.co.za', 'demo123', '+27 82 555 0101',
    'FFC-2026-88412', 'Verified', 'AV',
    'PropPulse Property Management (Pty) Ltd', '9045123456', 'FNB Trust Account', '**** 7741', 8.5, 2500,
    'PropPulse Agency', 0, 'Compliance Desk', '+27 21 440 9900'
  ).lastInsertRowid);

  // 2. Landlords
  const hendrikId = Number(insertUser.run(
    'landlord', 'Hendrik Botha', 'hendrik@bothatrust.co.za', 'demo123', '+27 83 412 8820',
    'IT 4421/2018', 'Verified', 'HB',
    'Botha Property Trust', '9188234112', 'First National Bank', '**** 4490', 8.5, 2500,
    'Botha Family Holdings', 0, 'Marelize Botha', '+27 83 412 8821'
  ).lastInsertRowid);

  const nalediId = Number(insertUser.run(
    'landlord', 'Naledi Khumalo', 'naledi@khumaloinvest.co.za', 'demo123', '+27 82 771 3340',
    '2019/482109/07', 'Verified', 'NK',
    'Khumalo Urban Investments (Pty) Ltd', '9422887123', 'Standard Bank', '**** 9182', 8.0, 3000,
    'Khumalo Capital Group', 0, 'Tshepo Khumalo', '+27 82 771 3341'
  ).lastInsertRowid);

  // 4-9. Tenants
  const liamId = Number(insertUser.run(
    'tenant', "Liam O'Connor", 'liam.oconnor@atlanticdev.co.za', 'demo123', '+27 72 301 9912',
    '9104155182083', 'Verified', 'LO',
    '', '', 'Nedbank', '**** 3310', 0, 0,
    'Atlantic Cloud Systems (Lead Architect)', 72000, 'Sinead O’Connor', '+27 72 301 9915'
  ).lastInsertRowid);

  const thandiweId = Number(insertUser.run(
    'tenant', 'Thandiwe Mokoena', 'thandiwe@mokoenamed.co.za', 'demo123', '+27 84 612 4409',
    '8809220481087', 'Verified', 'TM',
    '', '', 'Investec', '**** 6021', 0, 0,
    'Sandton Morningside Specialist Practice', 95000, 'Bongani Mokoena', '+27 84 612 4410'
  ).lastInsertRowid);

  const dawidId = Number(insertUser.run(
    'tenant', 'Dawid & Annette Smit', 'dawid.smit@gmail.com', 'demo123', '+27 79 884 1205',
    '8605145182084', 'Verified', 'DS',
    '', '', 'Absa', '**** 1184', 0, 0,
    'Cape Logistics Group (Operations Manager)', 76000, 'Annette Smit', '+27 79 884 1206'
  ).lastInsertRowid);

  const siphoId = Number(insertUser.run(
    'tenant', 'Sipho Ndlovu', 'sipho.ndlovu@finbridge.co.za', 'demo123', '+27 71 540 7788',
    '9002115642081', 'Verified', 'SN',
    '', '', 'Capitec', '**** 8823', 0, 0,
    'FinBridge Advisory (Senior Analyst)', 78000, 'Zanele Ndlovu', '+27 71 540 7789'
  ).lastInsertRowid);

  const priyaId = Number(insertUser.run(
    'tenant', 'Priya Naidoo', 'priya.naidoo@uctmed.ac.za', 'demo123', '+27 82 901 6621',
    '9307180823089', 'Verified', 'PN',
    '', '', 'FNB', '**** 5509', 0, 0,
    'Groote Schuur Research Unit', 64000, 'Kuben Naidoo', '+27 82 901 6622'
  ).lastInsertRowid);

  const johanId = Number(insertUser.run(
    'tenant', 'Johan & Carla Steyn', 'johan.steyn@outlook.co.za', 'demo123', '+27 83 221 7740',
    '8908115422083', 'Verified', 'JS',
    '', '', 'FNB', '**** 2044', 0, 0,
    'Steyn Civil Engineering (Senior Engineer)', 84000, 'Carla Steyn', '+27 83 221 7741'
  ).lastInsertRowid);

  // Properties
  const insertProp = db.prepare(`
    INSERT INTO properties (
      landlord_id, name, category, street_address, suburb, city, province, postal_code,
      municipal_account_ref, body_corporate_name, monthly_levy_estimate, commission_pct, access_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const bayviewId = Number(insertProp.run(
    hendrikId, 'Bayview Terraces', 'Residential', '48 Beach Road', 'Sea Point', 'Cape Town', 'Western Cape', '8005',
    'CCT-10492811', 'Bayview Body Corporate (SS 214/2014)', 3450, 8.5,
    'Security tag at front desk; caretaker Petrus (+27 73 111 2200) holds master riser keys.'
  ).lastInsertRowid);

  const foundryId = Number(insertProp.run(
    hendrikId, 'Foundry Residential Lofts', 'Residential', '118 Albert Road', 'Woodstock', 'Cape Town', 'Western Cape', '7925',
    'CCT-20938110', 'Foundry Lofts Body Corporate', 3800, 8.5,
    '24/7 security gate; underground residential parking access via Barron Street.'
  ).lastInsertRowid);

  const oakwoodId = Number(insertProp.run(
    nalediId, 'Oakwood Estate', 'Residential', '14 Grosvenor Road', 'Bryanston', 'Johannesburg', 'Gauteng', '2191',
    'COJ-55019283', 'Oakwood HOA', 4100, 8.0,
    'Visitor pin generated via MyEstate app; contact guardhouse on ext 101.'
  ).lastInsertRowid);

  const jacarandaId = Number(insertProp.run(
    nalediId, 'Jacaranda Corner', 'Residential', '22 4th Avenue', 'Parkhurst', 'Johannesburg', 'Gauteng', '2193',
    'COJ-88219044', 'Freehold (No Body Corporate)', 0, 8.0,
    'ADT armed response linked; electric fence energiser inside garage.'
  ).lastInsertRowid);

  // Units (10 units)
  const insertUnit = db.prepare(`
    INSERT INTO units (
      property_id, unit_number, unit_type, bedrooms, bathrooms, parking_bays, size_sqm,
      market_rent, deposit_required, status, electricity_type, water_type, listing_headline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const u301 = Number(insertUnit.run(bayviewId, 'Apt 301', 'Apartment', 2, 2, 2, 94, 18500, 37000, 'Occupied', 'Prepaid Meter', 'Municipal Billed', 'Ocean-facing 2-bed luxury apartment with balcony').lastInsertRowid);
  const u204 = Number(insertUnit.run(bayviewId, 'Apt 204', 'Apartment', 2, 1.5, 1, 82, 16800, 33600, 'Occupied', 'Prepaid Meter', 'Municipal Billed', 'Bright north-facing 2-bed apartment near promenade').lastInsertRowid);
  const u102 = Number(insertUnit.run(bayviewId, 'Apt 102', 'Apartment', 1, 1, 1, 58, 13900, 27800, 'Vacant', 'Prepaid Meter', 'Municipal Billed', 'Modern 1-bed lock-up-and-go steps from Sea Point Promenade').lastInsertRowid);

  const uG01 = Number(insertUnit.run(foundryId, 'Loft 101', 'Apartment', 2, 2, 2, 108, 22500, 45000, 'Occupied', 'Prepaid Meter', 'Municipal Billed', 'Double-volume 2-bed residential loft with Table Mountain views').lastInsertRowid);
  const u102F = Number(insertUnit.run(foundryId, 'Loft 104', 'Apartment', 2, 2, 2, 96, 19500, 39000, 'Occupied', 'Prepaid Meter', 'Municipal Billed', 'Sunny 2-bed residential loft apartment with fibre & backup inverter').lastInsertRowid);
  const u205F = Number(insertUnit.run(foundryId, 'Loft 205', 'Apartment', 1, 1, 1, 72, 15200, 30400, 'Under Application', 'Prepaid Meter', 'Municipal Billed', 'New York-style 1-bed residential loft apartment').lastInsertRowid);

  const uV4 = Number(insertUnit.run(oakwoodId, 'Villa 4', 'Townhouse', 3, 2.5, 2, 185, 24000, 48000, 'Occupied', 'Prepaid Meter', 'Municipal Billed', '3-bed cluster villa with private garden & solar backup').lastInsertRowid);
  const uV9 = Number(insertUnit.run(oakwoodId, 'Villa 9', 'Townhouse', 3, 2.5, 2, 190, 25500, 51000, 'Under Application', 'Prepaid Meter', 'Municipal Billed', 'Corner garden cluster near Bryanston Country Club').lastInsertRowid);

  const uMain = Number(insertUnit.run(jacarandaId, 'Main House', 'Freehold House', 3, 2, 2, 210, 21500, 43000, 'Occupied', 'Municipal Billed', 'Municipal Billed', 'Renovated Parkhurst heritage home with pool & solar geyser').lastInsertRowid);
  const uCot = Number(insertUnit.run(jacarandaId, 'Garden Cottage', 'Apartment', 1, 1, 1, 48, 9800, 19600, 'Maintenance', 'Sub-Metered', 'Included', 'Private 1-bed garden cottage (fresh repaint in progress)').lastInsertRowid);

  // Compliance Certificates
  const insertCoc = db.prepare(`
    INSERT INTO compliance_certificates (
      property_id, unit_id, cert_type, certificate_number, issued_by, issue_date, expiry_date, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCoc.run(bayviewId, u301, 'Electrical COC', 'ECOC-WC-98412', 'Table Bay Electrical (Reg #ECSA-4412)', '2025-01-15', '2027-01-15', 'Expiring Soon', 'Renewal booked for early Jan 2027 ahead of lease extension.');
  insertCoc.run(bayviewId, u301, 'Water/Plumbing COC', 'WCOC-CCT-77102', 'CapeFlow Plumbing Services', '2025-01-18', '2028-01-18', 'Valid', 'City of Cape Town transfer/rental plumbing compliance verified.');
  insertCoc.run(foundryId, uG01, 'Electrical COC', 'ECOC-CPT-3109', 'Table Bay Electrical', '2024-11-10', '2026-11-10', 'Expired', '2-year residential Electrical COC overdue — renewal inspection booked.');
  insertCoc.run(foundryId, uG01, 'Gas COC', 'GCOC-SAQCC-5519', 'Peninsula Gas Safe', '2025-06-01', '2027-06-01', 'Valid', 'Residential kitchen gas hob & geyser line certified.');
  insertCoc.run(oakwoodId, uV4, 'Electrical COC', 'ECOC-GP-66201', 'Highveld Sparks Electrical', '2025-03-10', '2027-03-10', 'Valid', 'Includes 5kVA Sunsynk inverter changeover compliance.');
  insertCoc.run(jacarandaId, uMain, 'Electrical COC', 'ECOC-GP-44108', 'JHB North Electrical', '2024-12-20', '2026-12-20', 'Expiring Soon', 'Due this month; electric fence COC also scheduled.');

  // Applications Pipeline
  const insertApp = db.prepare(`
    INSERT INTO applications (
      unit_id, applicant_name, applicant_email, applicant_phone, id_number, employer_name,
      net_monthly_income, credit_score, fica_complete, viewing_date, desired_move_in,
      proposed_lease_months, stage, agent_notes, landlord_recommendation
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertApp.run(
    uV9, 'Dr. Keabetswe Mahlangu', 'keabetswe.m@witshealth.co.za', '+27 82 555 8120', '8705140421088',
    'Wits Donald Gordon Medical Centre', 92000, 742, 1, '2026-11-28 14:00', '2027-01-01', 12,
    'Landlord Review', 'TPN score 742 (A-grade). 3 months bank statements & FICA verified. Affordability 27.7%.',
    'Awaiting Naledi Khumalo sign-off'
  );
  insertApp.run(
    u205F, 'Marcus & Elena Visser', 'marcus@vissermedia.co.za', '+27 76 410 2299', '9208035112084',
    'Visser Digital Productions', 54000, 688, 1, '2026-12-02 11:00', '2027-01-01', 12,
    'FICA & Credit Vetting', 'Joint application; verifying previous landlord reference in Gardens.', ''
  );
  insertApp.run(
    u102, 'Chloé Vermeulen', 'chloe.v@ateliercape.co.za', '+27 84 912 3301', '9601190281082',
    'Atelier Cape Architects', 46000, 710, 0, '2026-12-06 15:30', '2027-01-01', 12,
    'Viewing Scheduled', 'Afternoon viewing confirmed; requested proof of income & certified ID copy.', ''
  );
  insertApp.run(
    u102, 'Toby van Niekerk', 'toby.vn@gmail.com', '+27 72 881 0045', '9411225091081',
    'Takealot Logistics', 38000, 612, 0, '', '2027-01-01', 12,
    'New Inquiry', 'Enquired via Property24 portal; affordability borderline at 36.5%, requested co-signatory.', ''
  );

  // Leases
  const insertLease = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, renewal_proposed_rent, renewal_proposed_end_date, special_conditions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const l1 = Number(insertLease.run(
    'LSE-2025-301', u301, liamId, hendrikId, 'Fixed Term (CPA)', '2025-02-01', '2027-01-31',
    18500, 8.0, 1, 37000, 6.25, 4240.50, 'PP-TR-301-BV', 'Renewal Offered',
    19980, '2028-01-31', 'No pets without Trustee written consent. 2 basement bays (#14 & #15) included.'
  ).lastInsertRowid);

  const l2 = Number(insertLease.run(
    'LSE-2026-204', u204, priyaId, hendrikId, 'Fixed Term (CPA)', '2026-04-01', '2027-03-31',
    16800, 7.5, 1, 33600, 6.25, 1400.00, 'PP-TR-204-BV', 'Active',
    null, null, 'Standard residential CPA lease; prepaid electricity via City of Cape Town.'
  ).lastInsertRowid);

  const l3 = Number(insertLease.run(
    'LSE-2025-L101', uG01, dawidId, hendrikId, 'Fixed Term (CPA)', '2025-06-01', '2027-05-31',
    22500, 8.0, 1, 45000, 6.25, 4218.75, 'PP-TR-L101-FL', 'Active',
    null, null, 'Standard residential CPA lease; 2 undercover bays included, small cat approved by Trustees.'
  ).lastInsertRowid);

  const l4 = Number(insertLease.run(
    'LSE-2026-L104', u102F, johanId, hendrikId, 'Fixed Term (CPA)', '2026-03-01', '2028-02-28',
    19500, 8.0, 1, 39000, 6.25, 1828.13, 'PP-TR-L104-FL', 'Active',
    null, null, 'Includes 2 covered residential bays and 100Mbps fibre connection.'
  ).lastInsertRowid);

  const l5 = Number(insertLease.run(
    'LSE-2025-V4', uV4, thandiweId, nalediId, 'Fixed Term (CPA)', '2025-05-01', '2027-04-30',
    24000, 8.0, 1, 48000, 6.25, 4750.00, 'PP-TR-V4-OW', 'Active',
    null, null, 'Garden maintenance service included via HOA; 1 small dog permitted.'
  ).lastInsertRowid);

  const l6 = Number(insertLease.run(
    'LSE-2026-JC1', uMain, siphoId, nalediId, 'Fixed Term (CPA)', '2026-01-01', '2026-12-31',
    21500, 7.5, 1, 43000, 6.25, 2463.54, 'PP-TR-JC1-PK', 'Expiring Soon',
    null, null, 'CPA 40–80 business day notice window active; pool service bi-weekly by tenant.'
  ).lastInsertRowid);

  // Invoices & Payments across 6 months (2026-07 to 2026-12)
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

  const periods = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const activeLeaseConfigs = [
    { leaseId: l1, tenantId: liamId, code: '301', rent: 18500, elec: 0, water: 420, refuse: 310 },
    { leaseId: l2, tenantId: priyaId, code: '204', rent: 16800, elec: 0, water: 360, refuse: 310 },
    { leaseId: l3, tenantId: dawidId, code: 'L101', rent: 22500, elec: 0, water: 520, refuse: 340 },
    { leaseId: l4, tenantId: johanId, code: 'L104', rent: 19500, elec: 0, water: 440, refuse: 320 },
    { leaseId: l5, tenantId: thandiweId, code: 'V4', rent: 24000, elec: 0, water: 640, refuse: 480 },
    { leaseId: l6, tenantId: siphoId, code: 'JC1', rent: 21500, elec: 1680, water: 590, refuse: 440 },
  ];

  for (const period of periods) {
    const issueDate = `${period}-01`;
    const dueDate = `${period}-03`;
    for (const cfg of activeLeaseConfigs) {
      const total = cfg.rent + cfg.elec + cfg.water + cfg.refuse;
      const invNum = `INV-${period.replace('-', '')}-${cfg.code}`;

      let paid = total;
      let status: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue' = 'Paid';
      let arrearsStage: 'None' | 'Friendly Reminder Sent' | '7-Day Demand Sent' | '20-Day CPA Breach Notice' = 'None';

      // Realistic open/arrears scenarios in Nov & Dec 2026
      if (period === '2026-11' && cfg.tenantId === dawidId) {
        paid = 15000;
        status = 'Overdue';
        arrearsStage = '7-Day Demand Sent';
      } else if (period === '2026-12') {
        if (cfg.tenantId === dawidId) {
          paid = 0;
          status = 'Overdue';
          arrearsStage = 'Friendly Reminder Sent';
        } else if (cfg.tenantId === siphoId) {
          paid = 0;
          status = 'Unpaid';
          arrearsStage = 'None';
        }
      }

      const invId = Number(insertInv.run(
        invNum, cfg.leaseId, cfg.tenantId, period, issueDate, dueDate,
        cfg.rent, cfg.elec, cfg.water, cfg.refuse, 0, '', total, paid, status, arrearsStage
      ).lastInsertRowid);

      if (paid > 0) {
        insertPay.run(
          invId, cfg.tenantId, paid, `${period}-02`, 'EFT',
          `EFT-${period.replace('-', '')}-${cfg.code}`, 'Agent'
        );
      }
    }
  }

  // Landlord Remittance Statements (2026-07 to 2026-12)
  const insertStmt = db.prepare(`
    INSERT INTO landlord_statements (
      statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
      vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status,
      payout_date, payout_reference, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const period of periods) {
    const pShort = period.replace('-', '');
    // Hendrik Botha (l1 + l2 + l3 + l4)
    const hendrikGross = period === '2026-11'
      ? (18500 + 730) + (16800 + 670) + 15000 + (19500 + 760)
      : period === '2026-12'
      ? (18500 + 730) + (16800 + 670) + (19500 + 760)
      : (18500 + 730) + (16800 + 670) + (22500 + 860) + (19500 + 760);
    const hFee = Math.round(hendrikGross * 0.085 * 100) / 100;
    const hVat = Math.round(hFee * 0.15 * 100) / 100;
    const hMaint = period === '2026-10' ? 1850 : 0;
    const hLevy = 7250;
    const hNet = Math.round((hendrikGross - hFee - hVat - hMaint - hLevy) * 100) / 100;
    const isDec = period === '2026-12';
    insertStmt.run(
      `STMT-HB-${pShort}`, hendrikId, period, hendrikGross, hFee, hVat, hMaint, hLevy, hNet,
      isDec ? 'Pending Payout' : 'Paid Out',
      isDec ? '' : `${period}-06`,
      isDec ? '' : `FNB-EFT-HB-${pShort}`,
      isDec ? 'Awaiting Loft 101 December rent clearance before final sweep.' : 'Monthly rental remittance settled to Botha Property Trust.'
    );

    // Naledi Khumalo (l5 + l6)
    const nalediGross = period === '2026-12' ? (24000 + 1120) : (24000 + 1120) + (21500 + 2710);
    const nFee = Math.round(nalediGross * 0.08 * 100) / 100;
    const nVat = Math.round(nFee * 0.15 * 100) / 100;
    const nMaint = period === '2026-11' ? 1450 : 0;
    const nLevy = 4100;
    const nNet = Math.round((nalediGross - nFee - nVat - nMaint - nLevy) * 100) / 100;
    insertStmt.run(
      `STMT-NK-${pShort}`, nalediId, period, nalediGross, nFee, nVat, nMaint, nLevy, nNet,
      isDec ? 'Pending Payout' : 'Paid Out',
      isDec ? '' : `${period}-06`,
      isDec ? '' : `SBSA-EFT-NK-${pShort}`,
      isDec ? 'Jacaranda Corner December invoice pending tenant EFT.' : 'Monthly rental remittance settled to Khumalo Urban Investments.'
    );
  }

  // Contractors
  const insertContractor = db.prepare(`
    INSERT INTO contractors (company_name, contact_person, trade, phone, email, callout_fee, rating, verified_insured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const cPlumb = Number(insertContractor.run('CapeFlow Plumbing & Geysers', 'Gavin Jacobs', 'Plumbing & Geysers', '+27 82 334 9001', 'dispatch@capeflow.co.za', 650, 4.9, 1).lastInsertRowid);
  const cElec = Number(insertContractor.run('Highveld Sparks Electrical', 'Ruan Pretorius', 'Electrical & Solar', '+27 83 771 2040', 'jobs@highveldsparks.co.za', 700, 4.8, 1).lastInsertRowid);
  const cBuild = Number(insertContractor.run('UrbanCraft Waterproofing & Paint', 'Sizwe Dlamini', 'Waterproofing & General', '+27 72 609 4412', 'quotes@urbancraft.co.za', 500, 4.7, 1).lastInsertRowid);
  const cHvac = Number(insertContractor.run('Atlantic Air & Appliances', 'Marco Rossi', 'Aircon & Appliances', '+27 82 889 1122', 'service@atlanticair.co.za', 850, 4.9, 1).lastInsertRowid);
  const cLock = Number(insertContractor.run('MetroSafe Locksmiths & Access', 'Kevin Naicker', 'Security & Locks', '+27 79 441 8870', 'help@metrosafe.co.za', 550, 4.6, 1).lastInsertRowid);

  // Maintenance Tickets
  const insertTicket = db.prepare(`
    INSERT INTO maintenance_tickets (
      ticket_code, unit_id, tenant_id, contractor_id, title, description, category, priority,
      status, quoted_amount, quote_description, landlord_approval_status, landlord_notes,
      final_cost, cost_responsibility, scheduled_date, access_instructions, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Ticket 1: Pending Landlord Approval (Naledi Khumalo > R 3,000 limit!)
  insertTicket.run(
    'MNT-2026-104', uV4, thandiweId, cElec,
    'Inverter MPPT Board & Surge Arrestor Replacement',
    'Solar inverter displays F18 overload fault during load-shedding switchover; backup batteries not charging.',
    'Electrical & Solar', 'High', 'Pending Landlord Approval',
    6850, 'Supply & fit Sunsynk MPPT control board, Type 2 DC surge protection & COC re-test.',
    'Pending', '', null, 'Landlord', '2026-12-08 09:00',
    'Tenant available mornings before 10:30 or housekeeper Grace can grant access.', '2026-12-01 08:45:00', ''
  );

  // Ticket 2: In Progress
  insertTicket.run(
    'MNT-2026-103', u301, liamId, cPlumb,
    'Bathroom Mixer Leak & Pressure Valve Drip',
    'Noticeable drip under main en-suite vanity mixer and geyser overflow relief valve.',
    'Plumbing & Geysers', 'Medium', 'In Progress',
    1650, 'Replace 400kPa pressure control valve & Grohe cartridge seal.',
    'Not Required', 'Within R 2,500 agent auto-approve mandate.', null, 'Landlord', '2026-12-05 10:30',
    'Call Liam 30 mins prior; spare key with building caretaker Petrus.', '2026-11-29 14:20:00', ''
  );

  // Ticket 3: Reported (New from Tenant Dawid)
  insertTicket.run(
    'MNT-2026-105', uG01, dawidId, null,
    'Basement Garage Door Motor & Remote Sensor Fault',
    'Automated residential garage door stops halfway when closing; manual release needed.',
    'Security & Locks', 'High', 'Reported',
    null, '', 'Not Required', '', null, 'Landlord', '',
    'Tenant works from home Tue/Thu or leave keys with building concierge.', '2026-12-03 16:10:00', ''
  );

  // Ticket 4: Completed (Hendrik Oct)
  insertTicket.run(
    'MNT-2026-098', u204, priyaId, cLock,
    'Sliding Balcony Door Latch & Cylinder Replacement',
    'Balcony sliding door latch jammed; replaced cylinder and aligned rollers.',
    'Security & Locks', 'Medium', 'Completed',
    1850, 'Full cylinder kit + track alignment.', 'Not Required', 'Auto-approved under mandate.',
    1850, 'Landlord', '2026-10-14 09:00', 'Key with concierge.', '2026-10-11 11:00:00', '2026-10-14 13:30:00'
  );

  // Ticket 5: Completed (Naledi Nov)
  insertTicket.run(
    'MNT-2026-101', uCot, null, cBuild,
    'Garden Cottage Interior Repaint & Damp Seal',
    'Pre-letting refresh: anti-fungal damp seal on south wall and two coats washable matte.',
    'Waterproofing & General', 'Low', 'In Progress',
    4200, 'Full interior repaint + damp membrane.', 'Approved', 'Approved by Naledi via portal.',
    null, 'Landlord', '2026-12-04 08:00', 'Keys in Agent lockbox.', '2026-11-24 09:30:00', ''
  );
  void cHvac;

  // Inspections & Items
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

  // Inspection 1: Awaiting Tenant Sign-Off (Thandiwe Villa 4 Interim)
  const insp1 = Number(insertInsp.run(
    uV4, l5, 'Interim', '2026-12-02', '2026-12-02', 'Awaiting Tenant Sign-Off',
    'Property very well kept. Minor scuffing in passage noted as fair wear & tear; solar inverter fault logged separately.',
    1, 0, '', 0
  ).lastInsertRowid);
  const rooms1: Array<[string, string, string, string, number, string]> = [
    ['Entrance & Security', 'Excellent', 'Intercom, motorised gate & alarm sensors all responsive.', '', 0, 'None'],
    ['Lounge & Dining Area', 'Good', 'Tiled floors intact; light scuff mark on north passage wall (fair wear & tear).', '', 0, 'None'],
    ['Kitchen & Scullery', 'Excellent', 'Smeg gas hob, oven & Caesarstone tops spotless; extractor clean.', '', 0, 'None'],
    ['Main Bedroom & BICs', 'Good', 'Built-in cupboards & blinds operating smoothly.', '', 0, 'None'],
    ['Bathrooms & Geyser', 'Good', 'No damp or grout cracks; solar geyser drip tray dry.', '', 0, 'None'],
    ['Patio, Garden & Garage', 'Fair (Wear & Tear)', 'Inverter showing F18 fault (ticket MNT-2026-104 logged for Landlord approval).', '', 0, 'Landlord'],
  ];
  for (const r of rooms1) insertInspItem.run(insp1, ...r);

  // Inspection 2: Completed & Signed (Liam Apt 301 Ingoing)
  const insp2 = Number(insertInsp.run(
    u301, l1, 'Ingoing', '2025-02-01', '2025-02-01', 'Completed & Signed',
    'Handed over freshly painted in pristine condition with 2 sets of keys and 2 access tags.',
    1, 1, 'Agreed with all notes. Small hairline paint mark behind lounge door noted.', 0
  ).lastInsertRowid);
  const rooms2: Array<[string, string, string, string, number, string]> = [
    ['Entrance & Security', 'Excellent', 'Smart lock & intercom tested; 2 tags handed over.', 'Confirmed 2 tags received.', 0, 'None'],
    ['Lounge & Dining Area', 'Excellent', 'Oak vinyl flooring spotless; sea-facing sliders smooth.', 'Minor mark behind door.', 0, 'None'],
    ['Kitchen & Scullery', 'Excellent', 'Bosch oven & induction hob new.', 'Verified working.', 0, 'None'],
    ['Main Bedroom & BICs', 'Excellent', 'Carpets steam-cleaned prior to occupation.', 'Clean.', 0, 'None'],
    ['Bathrooms & Geyser', 'Excellent', 'Frameless glass shower sealed.', 'All good.', 0, 'None'],
    ['Balcony & Basement Bays', 'Excellent', 'Bays #14 and #15 clear.', 'Verified.', 0, 'None'],
  ];
  for (const r of rooms2) insertInspItem.run(insp2, ...r);

  // Inspection 3: Scheduled (Sipho Jacaranda Corner Pre-Renewal / Outgoing check)
  const insp3 = Number(insertInsp.run(
    uMain, l6, 'Interim', '2026-12-12', '', 'Scheduled',
    'Scheduled pre-expiry condition inspection ahead of 2026-12-31 lease milestone.',
    0, 0, '', 0
  ).lastInsertRowid);
  const rooms3: Array<[string, string, string, string, number, string]> = [
    ['Entrance & Security', 'Good', 'Pending inspection.', '', 0, 'None'],
    ['Lounge & Dining Area', 'Good', 'Pending inspection.', '', 0, 'None'],
    ['Kitchen & Stove', 'Good', 'Pending inspection.', '', 0, 'None'],
    ['Main Bedroom & BICs', 'Good', 'Pending inspection.', '', 0, 'None'],
    ['Bathrooms & Geyser', 'Good', 'Pending inspection.', '', 0, 'None'],
    ['Garden, Pool & Exterior', 'Good', 'Pending inspection.', '', 0, 'None'],
  ];
  for (const r of rooms3) insertInspItem.run(insp3, ...r);

  // Messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Thread with Landlord Hendrik
  insertMsg.run(
    'Loft 101 December Arrears & Bayview Renewal', hendrikId, agentId, foundryId,
    'Hi Hendrik, quick update: we sent Liam O’Connor the 8% renewal offer for Apt 301 (R 19,980/mo). Also, Dawid & Annette Smit (Loft 101) still have R 8,360 outstanding from November — we issued a 7-Day Demand Notice.',
    1, 1, '2026-12-02 09:15:00'
  );
  insertMsg.run(
    'Loft 101 December Arrears & Bayview Renewal', hendrikId, hendrikId, foundryId,
    'Thanks Annelize. Please keep me posted if Dawid submits a payment plan by Friday, and thanks for getting the Bayview renewal offer out early.',
    0, 1, '2026-12-02 11:40:00'
  );

  // Thread with Landlord Naledi
  insertMsg.run(
    'Oakwood Villa 4 Inverter Quote & Villa 9 Applicant', nalediId, agentId, oakwoodId,
    'Hi Naledi, we uploaded the R 6,850 Sunsynk MPPT repair quote for Villa 4 for your approval, as well as Dr. Keabetswe Mahlangu’s vetted application for Villa 9 (TPN 742).',
    1, 0, '2026-12-03 10:05:00'
  );

  // Thread with Tenant Liam
  insertMsg.run(
    'Apt 301 Lease Renewal Offer (2027–2028)', liamId, agentId, bayviewId,
    'Hi Liam, your fixed-term lease expires on 31 Jan 2027. We have loaded your 12-month renewal offer at R 19,980/month (8% escalation) in your Tenant Portal for easy review and acceptance.',
    1, 0, '2026-12-02 15:00:00'
  );

  // Thread with Tenant Thandiwe
  insertMsg.run(
    'Villa 4 Interim Inspection & Inverter Repair', thandiweId, agentId, oakwoodId,
    'Hi Thandiwe, thank you for welcoming us yesterday! Your interim inspection report is ready for your co-signature under Lease & Inspections, and Highveld Sparks’ inverter quote is with the owner.',
    1, 0, '2026-12-03 08:30:00'
  );

  // Announcements
  const insertAnn = db.prepare(`
    INSERT INTO announcements (title, body, audience, property_id, priority, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertAnn.run(
    'Bayview Terraces: Annual Water Tank & Pump Servicing',
    'City water booster pumps will undergo scheduled maintenance on Tuesday 9 Dec 2026 between 09:30 and 12:30. Please store drinking water beforehand.',
    'Tenants', bayviewId, 'Important', '2026-12-02 08:00:00'
  );
  insertAnn.run(
    'December Trust Cutoff & Festive Office Hours',
    'All rental EFT payments reflecting before 15:00 on 22 December will be included in the pre-holiday landlord sweep. Emergency 24/7 maintenance remains active on +27 82 555 0101.',
    'All', null, 'Normal', '2026-12-01 09:00:00'
  );
  insertAnn.run(
    'Oakwood Estate: Festive Gate Security & Visitor PINs',
    'From 12 Dec to 5 Jan, contractors require 24-hour prior registration with the HOA guardhouse and valid ID on arrival.',
    'Tenants', oakwoodId, 'Normal', '2026-12-03 12:00:00'
  );

  // Documents Vault
  const insertDoc = db.prepare(`
    INSERT INTO documents (
      title, category, property_id, lease_id, owner_user_id, visibility, file_name, file_size, summary_content, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDoc.run(
    'Signed Lease Agreement — Apt 301 Bayview Terraces', 'Lease Agreement', bayviewId, l1, liamId, 'both',
    'LSE-2025-301_Liam_OConnor_Signed.pdf', '1.4 MB',
    'RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nProperty: Apt 301, Bayview Terraces, 48 Beach Road, Sea Point\nLandlord: Botha Property Trust (rep. by PropPulse Property Management)\nTenant: Liam O’Connor (ID 9104155182083)\nTerm: 2025-02-01 to 2027-01-31\nMonthly Rental: R 18,500.00 | Escalation: 8.0% p.a.\nSecurity Deposit in Trust: R 37,000.00 (FNB Trust Ref PP-TR-301-BV) accruing interest per Rental Housing Act 50 of 1999.',
    '2025-01-25 14:00:00'
  );
  insertDoc.run(
    'Signed Lease Agreement — Villa 4 Oakwood Estate', 'Lease Agreement', oakwoodId, l5, thandiweId, 'both',
    'LSE-2025-V4_Thandiwe_Mokoena.pdf', '1.6 MB',
    'RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nProperty: Villa 4, Oakwood Estate, 14 Grosvenor Road, Bryanston\nLandlord: Khumalo Urban Investments (Pty) Ltd\nTenant: Thandiwe Mokoena (ID 8809220481087)\nTerm: 2025-05-01 to 2027-04-30\nMonthly Rental: R 24,000.00 | Deposit Held: R 48,000.00.',
    '2025-04-22 10:30:00'
  );
  insertDoc.run(
    'Signed Lease Agreement — Loft 101 Foundry Residential Lofts', 'Lease Agreement', foundryId, l3, dawidId, 'both',
    'LSE-2025-L101_Dawid_Smit.pdf', '1.5 MB',
    'RESIDENTIAL LEASE AGREEMENT (CPA COMPLIANT)\nPremises: Loft 101, Foundry Residential Lofts, 118 Albert Road, Woodstock\nTenant: Dawid & Annette Smit (ID 8605145182084)\nTerm: 24 Months (2025-06-01 to 2027-05-31) | Escalation: 8.0%\nRental: R 22,500.00/mo | Deposit Held in Trust: R 45,000.00.',
    '2025-05-20 16:00:00'
  );
  insertDoc.run(
    'Bayview Terraces Conduct & House Rules', 'Body Corporate Rules', bayviewId, null, null, 'both',
    'Bayview_Body_Corporate_Conduct_Rules_2026.pdf', '840 KB',
    'BAYVIEW BODY CORPORATE CONDUCT RULES\n1. Quiet hours: 22:00 to 07:00 daily.\n2. Short-term Airbnb/holiday letting strictly prohibited (<30 days).\n3. Refuse & recycling rooms located on Basement Level 1.\n4. Move-in/out bookings require 48-hour caretaker notice.',
    '2026-01-10 09:00:00'
  );
  insertDoc.run(
    'Managing Agent Mandate — Botha Property Trust', 'Agency Mandate', bayviewId, null, hendrikId, 'landlord',
    'PropPulse_Mandate_BothaTrust_2026.pdf', '620 KB',
    'EXCLUSIVE LETTING & FULL MANAGEMENT MANDATE\nClient: Botha Property Trust\nCommission: 8.5% excl. VAT on gross collected rental\nMaintenance Auto-Approve Threshold: R 2,500.00 per incident\nTrust Account: FNB PPRA Section 54 Trust Account.',
    '2025-01-05 11:00:00'
  );
  insertDoc.run(
    'Managing Agent Mandate — Khumalo Urban Investments', 'Agency Mandate', oakwoodId, null, nalediId, 'landlord',
    'PropPulse_Mandate_KhumaloUrban_2026.pdf', '590 KB',
    'EXCLUSIVE LETTING & FULL MANAGEMENT MANDATE\nClient: Khumalo Urban Investments (Pty) Ltd\nCommission: 8.0% excl. VAT on gross collected rental\nMaintenance Auto-Approve Threshold: R 3,000.00 per incident.',
    '2025-04-02 10:00:00'
  );
  insertDoc.run(
    'FICA & TPN Vetting Pack — Dr. Keabetswe Mahlangu', 'Application Vetting', oakwoodId, null, nalediId, 'landlord',
    'TPN_FICA_Pack_Mahlangu_Villa9.pdf', '910 KB',
    'APPLICANT SCREENING SUMMARY\nApplicant: Dr. Keabetswe Mahlangu\nTPN Credit Score: 742 (Low Risk / A-Grade)\nVerified Net Income: R 92,000/mo | Rent-to-Income: 27.7%\nFICA ID, Proof of Address & 3 Months Bank Statements verified.',
    '2026-11-30 13:15:00'
  );
  insertDoc.run(
    'PPRA Agency Fidelity Fund Certificate 2026', 'Compliance & Trust', null, null, agentId, 'both',
    'PPRA_FFC_PropPulse_2026.pdf', '410 KB',
    'PROPERTY PRACTITIONERS REGULATORY AUTHORITY\nEntity: PropPulse Property Management (Pty) Ltd\nFFC Number: FFC-2026-88412 | Valid through 31 Dec 2026\nTrust Account Audited by Mazars SA.',
    '2026-01-02 08:00:00'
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

export function seedAgencyPortal(db: DatabaseSync): void {
  // Ensure singleton agency_settings row
  const settingsRow = db.prepare('SELECT COUNT(*) AS c FROM agency_settings').get() as { c: number };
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

  // Ensure Agency Principal user exists
  const agencyUser = db.prepare("SELECT id FROM users WHERE role = 'agency' LIMIT 1").get() as { id: number } | undefined;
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

  // Ensure additional team agents exist for multi-agent agency oversight
  const existingThabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get() as { id: number } | undefined;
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

  const existingMarelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get() as { id: number } | undefined;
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

  // Ensure Annelize has clean branch & split defaults
  db.prepare(`
    UPDATE users
    SET branch = 'Cape Town', agent_split_pct = 65, monthly_target = 10000, ffc_expiry_date = '2027-08-31'
    WHERE LOWER(email) = 'annelize@proppulse.co.za'
  `).run();

  // Assign properties across Cape Town (Annelize) and Johannesburg (Thabo) if unassigned
  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get() as { id: number } | undefined;
  if (annelize) {
    db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL AND province = 'Western Cape'").run(annelize.id);
  }
  if (thaboId) {
    db.prepare("UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL AND province = 'Gauteng'").run(thaboId);
  }
  if (annelize) {
    db.prepare('UPDATE properties SET assigned_agent_id = ? WHERE assigned_agent_id IS NULL').run(annelize.id);
  }
}

export function seedAdditionalResidentialHouses(db: DatabaseSync): void {
  const exists = db.prepare("SELECT id FROM properties WHERE name = 'Constantia Oaks Homestead' LIMIT 1").get();
  if (exists) return;

  const hendrik = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'hendrik@bothatrust.co.za'").get() as { id: number } | undefined;
  const naledi = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'naledi@khumaloinvest.co.za'").get() as { id: number } | undefined;
  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get() as { id: number } | undefined;
  const thabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get() as { id: number } | undefined;
  const marelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get() as { id: number } | undefined;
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

  // 1. Constantia Oaks Homestead (Vacant — Cape Town)
  const pConst = Number(insertProp.run(
    hendrik.id, marelize?.id || annelize?.id || null,
    'Constantia Oaks Homestead', '18 Pagasvlei Road', 'Constantia', 'Cape Town', 'Western Cape', '7806',
    'CCT-77821904', 'Freehold (No Body Corporate)', 0, 8.5,
    'Automated driveway gate; alarm code & borehole pump manual in kitchen pantry.'
  ).lastInsertRowid);
  const uConst = Number(insertUnit.run(
    pConst, 'Main Residence', 4, 3.5, 3, 360, 42000, 84000, 'Vacant',
    'Prepaid + 8kVA Solar', 'Borehole & Municipal',
    '4-bed Constantia family home with heated pool, borehole, solar inverter & lush garden'
  ).lastInsertRowid);
  insertCoc.run(pConst, uConst, 'Electrical COC', 'ECOC-WC-88401', 'Southern Suburbs Electrical', '2025-09-12', '2027-09-12', 'Valid', 'Includes 8kVA Sunsynk solar installation.');
  insertCoc.run(pConst, uConst, 'Water/Plumbing COC', 'WCOC-CCT-55901', 'CapeFlow Plumbing Services', '2025-09-15', '2028-09-15', 'Valid', 'City of Cape Town bylaw compliant.');

  // 2. Claremont Heritage House (Occupied — Cape Town)
  const pClar = Number(insertProp.run(
    hendrik.id, annelize?.id || null,
    'Claremont Heritage House', '9 Cavendish Close', 'Claremont', 'Cape Town', 'Western Cape', '7708',
    'CCT-66412098', 'Freehold (No Body Corporate)', 0, 8.5,
    'Street-facing pedestrian gate with intercom; double garage remote handed to tenant.'
  ).lastInsertRowid);
  const uClar = Number(insertUnit.run(
    pClar, 'Main House', 3, 2, 2, 225, 28500, 57000, 'Occupied',
    'Prepaid Meter', 'Municipal Billed',
    'Renovated 3-bed Claremont family home walking distance to top schools & Cavendish'
  ).lastInsertRowid);
  insertCoc.run(pClar, uClar, 'Electrical COC', 'ECOC-WC-71022', 'Table Bay Electrical', '2025-05-01', '2027-05-01', 'Valid', 'Full DB upgrade certified.');

  const tBarnard = Number(insertTenant.run(
    'Claire & Pieter Barnard', 'claire.barnard@capemed.co.za', '+27 82 614 8820', '8904120412082', 'CB',
    'Claremont Surgical Associates', 112000, 'Hendrik Barnard', '+27 82 614 8821'
  ).lastInsertRowid);
  const lClar = Number(insertLease.run(
    'LSE-2026-CL1', uClar, tBarnard, hendrik.id, '2026-02-01', '2027-01-31',
    28500, 57000, 2968.75, 'PP-TR-CL1-CH', '2 family pets permitted; garden maintained by tenant.'
  ).lastInsertRowid);
  insertInv.run('INV-202612-CL1', lClar, tBarnard, 28500, 0, 680, 420, 29600, 29600);

  // 3. Waterkloof Ridge Family Home (Vacant — Pretoria)
  const pWat = Number(insertProp.run(
    naledi.id, thabo?.id || annelize?.id || null,
    'Waterkloof Ridge Family Home', '42 Aries Street', 'Waterkloof Ridge', 'Pretoria', 'Gauteng', '0181',
    'COT-99301442', 'Freehold (Boomed Suburb)', 950, 8.0,
    'Boomed street security; keys stored at Johannesburg branch office.'
  ).lastInsertRowid);
  const uWat = Number(insertUnit.run(
    pWat, 'Main Residence', 4, 3, 2, 310, 31000, 62000, 'Vacant',
    'Prepaid + Solar Backup', 'Municipal Billed',
    '4-bed entertainer home in boomed Waterkloof Ridge with lapa, pool & solar backup'
  ).lastInsertRowid);
  insertCoc.run(pWat, uWat, 'Electrical COC', 'ECOC-GP-80211', 'Tshwane Sparks Electrical', '2025-10-01', '2027-10-01', 'Valid', 'Solar & electric fence certified.');
  insertCoc.run(pWat, uWat, 'Gas COC', 'GCOC-GP-44102', 'Highveld Gas Safe', '2025-10-02', '2027-10-02', 'Valid', 'Kitchen gas hob & braai manifold certified.');

  // 4. Dainfern Valley Residence (Occupied — Johannesburg)
  const pDain = Number(insertProp.run(
    naledi.id, thabo?.id || annelize?.id || null,
    'Dainfern Valley Residence', '114 Riverbend Lane', 'Dainfern', 'Johannesburg', 'Gauteng', '2055',
    'COJ-44109822', 'Dainfern Valley Estate HOA', 3850, 8.0,
    'Biometric estate access; contractor clearance via HOA portal.'
  ).lastInsertRowid);
  const uDain = Number(insertUnit.run(
    pDain, 'Main House', 4, 3.5, 2, 340, 36500, 73000, 'Occupied',
    'Prepaid Meter', 'Municipal Billed',
    '4-bed riverside estate house with covered patio, pool & staff accommodation'
  ).lastInsertRowid);
  insertCoc.run(pDain, uDain, 'Electrical COC', 'ECOC-GP-51904', 'Highveld Sparks Electrical', '2025-01-20', '2027-01-20', 'Expiring Soon', 'Renewal scheduled with estate electrician.');

  const tMolefe = Number(insertTenant.run(
    'Mpho & Lindiwe Molefe', 'mpho.molefe@sandtonlaw.co.za', '+27 83 701 5544', '8509195281089', 'MM',
    'Molefe & Partners Attorneys', 138000, 'Kgomotso Molefe', '+27 83 701 5545'
  ).lastInsertRowid);
  const lDain = Number(insertLease.run(
    'LSE-2026-DV1', uDain, tMolefe, naledi.id, '2026-03-01', '2028-02-28',
    36500, 73000, 3421.88, 'PP-TR-DV1-DF', '24-month corporate-backed residential lease; estate rules apply.'
  ).lastInsertRowid);
  insertInv.run('INV-202612-DV1', lDain, tMolefe, 36500, 0, 890, 510, 37900, 37900);

  // 5. Umhlanga Ridge Coastal House (Under Application — Durban / KZN)
  const pUmh = Number(insertProp.run(
    hendrik.id, marelize?.id || annelize?.id || null,
    'Umhlanga Ridge Coastal House', '7 Marine View Drive', 'Umhlanga Rocks', 'Durban', 'KwaZulu-Natal', '4320',
    'ETH-31098455', 'Freehold (No Body Corporate)', 0, 8.5,
    'Blue Security armed response; lockbox mounted beside garage side door.'
  ).lastInsertRowid);
  const uUmh = Number(insertUnit.run(
    pUmh, 'Main House', 3, 2.5, 2, 255, 29500, 59000, 'Under Application',
    'Prepaid Meter', 'Municipal Billed',
    'Sea-view 3-bed coastal house with timber entertainment deck, splash pool & ducted aircon'
  ).lastInsertRowid);
  insertCoc.run(pUmh, uUmh, 'Electrical COC', 'ECOC-KZN-60114', 'North Coast Electrical', '2025-11-05', '2027-11-05', 'Valid', 'Ducted HVAC & surge protection certified.');
}

export function seedResidentialHouseLandlords(db: DatabaseSync): void {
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
    'Dr. Gerhard Kruger', 'gerhard@krugertrust.co.za', '+27 82 451 9021', 'IT 3188/2016', 'GK',
    'Kruger Family Trust', '9051284710', 'Investec Private Bank', '**** 6102', 8.5, 3500,
    'Elsa Kruger', '+27 82 451 9022'
  ).lastInsertRowid);

  const sitholeId = Number(insertLandlord.run(
    'Bongani Sithole', 'bongani@sitholeprop.co.za', '+27 83 609 3318', '7908145312084', 'BS',
    'Sithole Residential Holdings', '9244109823', 'Absa Private Bank', '**** 2847', 8.0, 3000,
    'Nomsa Sithole', '+27 83 609 3319'
  ).lastInsertRowid);

  const ismailId = Number(insertLandlord.run(
    'Farhana Ismail', 'farhana@ismailestates.co.za', '+27 82 884 7120', '2018/512098/07', 'FI',
    'Ismail Estate Investments (Pty) Ltd', '9388412009', 'Nedbank Private Wealth', '**** 7390', 8.0, 4000,
    'Yusuf Ismail', '+27 82 884 7121'
  ).lastInsertRowid);

  const pretoriusId = Number(insertLandlord.run(
    'Riaan Pretorius', 'riaan@pretoriuscoastal.co.za', '+27 84 712 4401', 'IT 1904/2020', 'RP',
    'Pretorius Coastal Trust', '9110928374', 'First National Bank', '**** 5088', 8.5, 2500,
    'Michelle Pretorius', '+27 84 712 4402'
  ).lastInsertRowid);

  // Assign each residential house & its active lease to its dedicated landlord
  const assignProp = db.prepare('UPDATE properties SET landlord_id = ? WHERE name = ?');
  const assignLease = db.prepare(`
    UPDATE leases SET landlord_id = ?
    WHERE unit_id IN (SELECT u.id FROM units u JOIN properties p ON p.id = u.property_id WHERE p.name = ?)
  `);

  assignProp.run(krugerId, 'Constantia Oaks Homestead');
  assignProp.run(krugerId, 'Claremont Heritage House');
  assignLease.run(krugerId, 'Claremont Heritage House');

  assignProp.run(sitholeId, 'Waterkloof Ridge Family Home');

  assignProp.run(ismailId, 'Dainfern Valley Residence');
  assignLease.run(ismailId, 'Dainfern Valley Residence');

  assignProp.run(pretoriusId, 'Umhlanga Ridge Coastal House');

  // Seed December 2026 remittance statements for the two occupied house landlords
  const insertStmt = db.prepare(`
    INSERT INTO landlord_statements (
      statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
      vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status,
      payout_date, payout_reference, notes
    ) VALUES (?, ?, '2026-12', ?, ?, ?, 0, ?, ?, 'Paid Out', '2026-12-05', ?, ?)
  `);

  // Kruger Family Trust (Claremont Heritage House: R29,600 collected, 8.5% fee)
  const kGross = 29600;
  const kFee = Math.round(kGross * 0.085 * 100) / 100;
  const kVat = Math.round(kFee * 0.15 * 100) / 100;
  const kNet = Math.round((kGross - kFee - kVat) * 100) / 100;
  insertStmt.run('STMT-GK-202612', krugerId, kGross, kFee, kVat, 0, kNet, 'INV-EFT-GK-202612', 'Claremont Heritage House Dec rental settled; Constantia Oaks currently marketed.');

  // Ismail Estate Investments (Dainfern Valley Residence: R37,900 collected, 8.0% fee, R3,850 HOA levy)
  const iGross = 37900;
  const iFee = Math.round(iGross * 0.08 * 100) / 100;
  const iVat = Math.round(iFee * 0.15 * 100) / 100;
  const iLevy = 3850;
  const iNet = Math.round((iGross - iFee - iVat - iLevy) * 100) / 100;
  insertStmt.run('STMT-FI-202612', ismailId, iGross, iFee, iVat, iLevy, iNet, 'NED-EFT-FI-202612', 'Dainfern Valley Residence Dec rental settled net of HOA levy.');
}

export function seedMarketingData(db: DatabaseSync): void {
  const accCount = db.prepare('SELECT COUNT(*) AS c FROM social_accounts').get() as { c: number };
  if (accCount.c === 0) {
    const insertAcc = db.prepare(`
      INSERT INTO social_accounts (platform, handle, page_name, profile_url, followers_count, status, connected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAcc.run('Instagram', '@proppulse.sa', 'PropPulse Rentals SA', 'https://instagram.com/proppulse.sa', 4820, 'Connected', '2026-10-12');
    insertAcc.run('Facebook', 'PropPulseRentalsSA', 'PropPulse Property Management', 'https://facebook.com/PropPulseRentalsSA', 6340, 'Connected', '2026-10-12');
    insertAcc.run('LinkedIn', 'proppulse-sa', 'PropPulse Residential Lettings', 'https://linkedin.com/company/proppulse-sa', 2190, 'Connected', '2026-11-01');
    insertAcc.run('WhatsApp Business', '+27 82 555 0101', 'PropPulse Lettings Desk', 'https://wa.me/27825550101', 1450, 'Connected', '2026-10-15');
    insertAcc.run('TikTok', '@proppulse_tours', 'PropPulse Property Tours', 'https://tiktok.com/@proppulse_tours', 3120, 'Disconnected', '');
    insertAcc.run('Property24', 'agency-proppulse-88412', 'PropPulse SA Syndication Feed', 'https://property24.com', 0, 'Connected', '2026-09-01');
  }

  const postCount = db.prepare('SELECT COUNT(*) AS c FROM marketing_posts').get() as { c: number };
  if (postCount.c > 0) return;

  const findUnit = db.prepare('SELECT id, property_id FROM units WHERE unit_number = ? LIMIT 1');
  const u102 = findUnit.get('Apt 102') as { id: number; property_id: number } | undefined;
  const u205 = findUnit.get('Loft 205') as { id: number; property_id: number } | undefined;
  const uV9 = findUnit.get('Villa 9') as { id: number; property_id: number } | undefined;
  if (!u102 || !u205 || !uV9) return;

  const insertPost = db.prepare(`
    INSERT INTO marketing_posts (
      property_id, unit_id, title, caption, hashtags, cta_label, platforms_json,
      banner_theme, status, scheduled_for, published_at, reach_count, clicks_count, inquiries_count, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertPost.run(
    u102.property_id, u102.id,
    'Sea Point Lock-Up-and-Go — Apt 102 Available 1 Jan',
    'Wake up steps from the Sea Point Promenade! Modern 1-bed apartment at Bayview Terraces (58 m²) with secure basement parking, prepaid electricity & 24/7 access control. R 13,900/mo. DM or tap below to book a viewing this week.',
    '#SeaPointRentals #CapeTownProperty #ToLetSA #AtlanticSeaboard #PropPulseSA',
    'Book a Viewing',
    JSON.stringify(['Instagram', 'Facebook', 'WhatsApp Business']),
    'emerald', 'Published', '', '2026-12-02 09:30', 2840, 194, 7, 'Annelize van der Merwe'
  );

  insertPost.run(
    u205.property_id, u205.id,
    'Woodstock 1-Bed Residential Loft — Backup Inverter Included',
    'Load-shedding ready New York-style 1-bed loft at Foundry Residential Lofts, Woodstock! 72 m² double-volume residential apartment with fibre + secure bay. R 15,200/mo.',
    '#WoodstockCapeTown #WoodstockLiving #CapeTownRentals #ResidentialSA #PropPulseSA',
    'WhatsApp Agent',
    JSON.stringify(['Instagram', 'LinkedIn']),
    'indigo', 'Published', '', '2026-12-04 11:00', 1920, 128, 4, 'Annelize van der Merwe'
  );

  insertPost.run(
    uV9.property_id, uV9.id,
    'Bryanston 3-Bed Cluster Villa with Private Garden & Solar',
    'Spacious 3-bedroom, 2.5-bath cluster villa in prestigious Oakwood Estate, Bryanston (190 m²). Private walled garden, double garage & estate security near Bryanston Country Club. R 25,500/mo.',
    '#BryanstonRentals #SandtonLiving #JohannesburgProperty #EstateLiving #PropPulseSA',
    'Apply Online',
    JSON.stringify(['Facebook', 'LinkedIn', 'Property24']),
    'amber', 'Scheduled', '2026-12-09 08:30', '', 0, 0, 0, 'Thabo Mthembu'
  );
}

export function seedAgentWorkLogs(db: DatabaseSync): void {
  const count = db.prepare('SELECT COUNT(*) AS c FROM agent_work_logs').get() as { c: number };
  if (count.c > 0) return;

  const annelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get() as { id: number } | undefined;
  const thabo = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get() as { id: number } | undefined;
  const marelize = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get() as { id: number } | undefined;

  const findProp = db.prepare('SELECT id FROM properties WHERE name = ? LIMIT 1');
  const pBay = findProp.get('Bayview Terraces') as { id: number } | undefined;
  const pClar = findProp.get('Claremont Heritage House') as { id: number } | undefined;
  const pConst = findProp.get('Constantia Oaks Homestead') as { id: number } | undefined;
  const pOak = findProp.get('Oakwood Estate') as { id: number } | undefined;
  const pDain = findProp.get('Dainfern Valley Residence') as { id: number } | undefined;

  const insert = db.prepare(`
    INSERT INTO agent_work_logs (
      agent_id, agent_name, property_id, work_type, title, description, outcome,
      hours_spent, work_date, visible_to_landlord, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insert.run(
    annelize?.id || 1, 'Annelize van der Merwe', pClar?.id || null, 'Leasing Milestone',
    'Leased Claremont Heritage House in 6 Days at Full Asking Rent',
    'Coordinated twilight photography, ran targeted Instagram & Property24 campaigns, hosted 5 private viewings, completed TPN/FICA vetting, and executed 12-month CPA lease with full R 57,000 trust deposit cleared.',
    'Signed R 28,500/mo lease • Zero vacancy loss', 6.5, '2026-12-01', 1, 1
  );

  insert.run(
    annelize?.id || 1, 'Annelize van der Merwe', pBay?.id || null, 'Property Viewing',
    'Hosted 3 Back-to-Back Sea Point Viewings for Apt 102',
    'Conducted guided walkthroughs with Chloé Vermeulen, Kagiso Maseko, and Brendan Ferreira; gathered detailed pricing & layout feedback and dispatched FICA packs to top 2 hot prospects.',
    '2 Hot Leads ready for application', 2.5, '2026-12-03', 1, 1
  );

  insert.run(
    marelize?.id || annelize?.id || 1, 'Marelize Joubert', pConst?.id || null, 'Property Listing Prep',
    'Full Listing Staging, Photography & Social Launch — Constantia Oaks',
    'Prepared 4-bedroom Constantia homestead for market launch, coordinated garden clean-up & pool balance check, captured 24 HDR listing photos and drafted multi-channel social posts.',
    'Listing live at R 42,000/mo across 4 channels', 4.0, '2026-12-04', 1, 1
  );

  insert.run(
    thabo?.id || annelize?.id || 1, 'Thabo Mthembu', pOak?.id || null, 'Maintenance Supervised',
    'Negotiated Sunsynk Solar Inverter Repair Quote & On-Site Diagnosis',
    'Met Highveld Sparks Electrical on site at Villa 4, verified F18 overload error logs, obtained competitive R 6,850 quote (saving R 1,950 vs initial estimate) and routed to Landlord Portal for sign-off.',
    'Saved owner R 1,950 • Quote ready for approval', 2.0, '2026-12-02', 1, 1
  );

  insert.run(
    thabo?.id || annelize?.id || 1, 'Thabo Mthembu', pDain?.id || null, 'Inspection Completed',
    'Completed Mid-Lease Condition Walkthrough — Dainfern Valley',
    'Audited all 6 residential zones, pool pump, and estate garden perimeter with tenants Mpho & Lindiwe Molefe; confirmed property maintained in excellent condition with zero defects.',
    '100% compliant • Report archived in vault', 1.5, '2026-11-29', 1, 0
  );

  insert.run(
    annelize?.id || 1, 'Annelize van der Merwe', pBay?.id || null, 'Landlord Report',
    'Prepared December CPA Renewal & Market Rental Benchmark',
    'Analysed 12 comparable Sea Point 2-bed rentals and presented 8.0% escalation proposal (R 19,980/mo) for Apt 301 renewal ahead of 40–80 business day CPA deadline.',
    'Renewal offer delivered to tenant portal', 1.5, '2026-12-02', 1, 0
  );
}

export function seedLeadsAndViewings(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM leads').get() as { count: number };
  if (existing.count > 0) return;

  const findUnit = db.prepare('SELECT id, property_id FROM units WHERE unit_number = ? LIMIT 1');
  const u102 = findUnit.get('Apt 102') as { id: number; property_id: number } | undefined;
  const u205 = findUnit.get('Loft 205') as { id: number; property_id: number } | undefined;
  const uV9 = findUnit.get('Villa 9') as { id: number; property_id: number } | undefined;
  const uCot = findUnit.get('Garden Cottage') as { id: number; property_id: number } | undefined;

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
    'Chloé Vermeulen', 'chloe.v@ateliercape.co.za', '+27 84 912 3301', 'Property24', 'Shown Property', 'Hot',
    13000, 15500, 'Sea Point / Green Point', '2027-01-01', u102.id, '2026-12-06',
    'Relocating from Gardens; wants lock-up-and-go close to promenade with secure parking.', '2026-11-29 10:15:00'
  ).lastInsertRowid);

  const lead2 = Number(insertLead.run(
    'Kagiso Maseko', 'kagiso.maseko@investcap.co.za', '+27 82 441 7092', 'Private Property', 'Shown Property', 'Hot',
    14000, 17000, 'Sea Point / Woodstock', '2027-01-01', u102.id, '2026-12-06',
    'Works hybrid in CBD; viewed both Apt 102 and Loft 205 — deciding over the weekend.', '2026-11-30 14:20:00'
  ).lastInsertRowid);

  const lead3 = Number(insertLead.run(
    'Dr. Keabetswe Mahlangu', 'keabetswe.m@witshealth.co.za', '+27 82 555 8120', 'Referral', 'Converted', 'Hot',
    22000, 28000, 'Bryanston / Sandton', '2027-01-01', uV9.id, '',
    'Loved the solar backup and estate security. Formal application submitted and now in Landlord Review.', '2026-11-25 09:00:00'
  ).lastInsertRowid);

  const lead4 = Number(insertLead.run(
    'Rohan Patel', 'rohan@patelfin.co.za', '+27 79 305 1188', 'WhatsApp / Direct', 'Viewing Scheduled', 'Warm',
    23000, 27000, 'Bryanston / Morningside', '2027-02-01', uV9.id, '2026-12-07',
    'Asking about pet approval for 1 medium golden retriever and fibre speed.', '2026-12-03 16:40:00'
  ).lastInsertRowid);

  const lead5 = Number(insertLead.run(
    'Zanele Dube', 'zanele.dube@creativehub.co.za', '+27 71 890 4412', 'Website', 'Contacted', 'Warm',
    9000, 11500, 'Parkhurst / Greenside', '2027-01-15', uCot.id, '2026-12-07',
    'Very keen on Garden Cottage once interior repaint finishes next week.', '2026-12-04 08:30:00'
  ).lastInsertRowid);

  const lead6 = Number(insertLead.run(
    'Brendan Ferreira', 'brendan.f@capewines.co.za', '+27 83 620 9931', 'Property24', 'Cold / Lost', 'Cold',
    12000, 14000, 'Sea Point', '2027-01-01', u102.id, '',
    'Viewed Apt 102 on 1 Dec; needed 2 bedrooms for visiting parents so opted for a larger unit in Claremont.', '2026-11-28 11:00:00'
  ).lastInsertRowid);

  // Seed chronological Property Viewings ("who was shown which property")
  insertViewing.run(
    lead1, '', '', '', 'Property24', u102.property_id, u102.id, 'Annelize van der Merwe', '2026-12-03 15:30', 'Attended', 'Hot',
    'Loved natural light and balcony proximity to Sea Point Promenade. Requested application link.',
    'Follow up on FICA & 3-month bank statements'
  );
  insertViewing.run(
    lead2, '', '', '', 'Private Property', u102.property_id, u102.id, 'Annelize van der Merwe', '2026-12-02 12:00', 'Attended', 'Warm',
    'Liked the complex security and bay; wants to compare against Loft 205 before choosing.',
    'Check preference after second viewing'
  );
  insertViewing.run(
    lead2, '', '', '', 'Private Property', u205.property_id, u205.id, 'Annelize van der Merwe', '2026-12-04 10:30', 'Attended', 'Hot',
    'Very impressed with double-volume residential loft layout and backup inverter.',
    'Send formal rental application pack'
  );
  insertViewing.run(
    lead6, '', '', '', 'Property24', u102.property_id, u102.id, 'Annelize van der Merwe', '2026-12-01 16:00', 'Attended', 'Cold',
    'Unit condition excellent, but 1 bedroom is too small for family needs.',
    'Keep on mailing list if a 2-bed becomes vacant'
  );
  insertViewing.run(
    lead3, '', '', '', 'Referral', uV9.property_id, uV9.id, 'Annelize van der Merwe', '2026-11-28 14:00', 'Attended', 'Hot',
    'Immediately requested application form after viewing garden and solar inverter setup.',
    'Converted to formal application'
  );
  insertViewing.run(
    lead4, '', '', '', 'WhatsApp / Direct', uV9.property_id, uV9.id, 'Annelize van der Merwe', '2026-12-07 11:00', 'Scheduled', 'Pending',
    'Backup viewing scheduled in case primary applicant falls through; confirm HOA pet policy beforehand.',
    'Send MyEstate visitor gate pin 1 hour before viewing'
  );
  insertViewing.run(
    lead5, '', '', '', 'Website', uCot.property_id, uCot.id, 'Annelize van der Merwe', '2026-12-08 16:30', 'Scheduled', 'Pending',
    'First walkthrough scheduled immediately after UrbanCraft finishes repaint.',
    'Confirm keys in lockbox prior to arrival'
  );
  // Calendar-scheduled prospects not yet added to Leads CRM (ready to test "Complete Viewing -> Add to Leads & Viewings")
  insertViewing.run(
    null, 'Tanya Bothma', '+27 82 619 4022', 'tanya.bothma@designlab.co.za', 'Property24',
    u102.property_id, u102.id, 'Annelize van der Merwe', '2026-12-09 14:00', 'Scheduled', 'Pending',
    'Booked via Property24 calendar request; interested in 1 Jan occupation.',
    'Meet at Bayview front security desk'
  );
  insertViewing.run(
    null, 'Sibusiso Khumalo', '+27 73 911 2480', 'sibusiso@kznlogistics.co.za', 'WhatsApp / Direct',
    u205.property_id, u205.id, 'Annelize van der Merwe', '2026-12-10 10:30', 'Scheduled', 'Pending',
    'Relocating from Durban for new tech role in Woodstock.',
    'Confirm fibre speed & parking bay allocation'
  );
}

export function seedFormsDatabases(db: DatabaseSync): void {
  // 1. Seed Agency Forms Database (Principal-uploaded official forms for the whole agency)
  const agencyCount = db.prepare('SELECT COUNT(*) AS c FROM agency_forms').get() as { c: number };
  if (agencyCount.c === 0) {
    const principal = db.prepare("SELECT id, name FROM users WHERE role = 'agency' LIMIT 1").get() as { id: number; name: string } | undefined;
    const uploaderId = principal?.id ?? 1;
    const uploaderName = principal?.name ?? 'Pieter van Zyl';

    const insertAgencyForm = db.prepare(`
      INSERT INTO agency_forms (
        uploaded_by_user_id, uploaded_by_name, title, category, audience, version,
        file_name, file_size, description, form_content, is_mandatory, download_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertAgencyForm.run(
      uploaderId, uploaderName,
      'PropPulse SA Standard Residential Lease Agreement (CPA Compliant)',
      'Lease & Mandate', 'Tenant Facing', 'v3.2',
      'PropPulse_CPA_Residential_Lease_v3.2.pdf', '420 KB',
      'Official South African fixed-term residential lease agreement compliant with the Consumer Protection Act (CPA) and Rental Housing Act.',
      'STANDARD RESIDENTIAL LEASE AGREEMENT (REPUBLIC OF SOUTH AFRICA)\n1. Parties: Landlord (represented by PropPulse Property Management (Pty) Ltd) & Tenant.\n2. Rental & Escalation: Monthly rental payable in advance on the 1st of each month; annual escalation as agreed in Schedule A.\n3. Section 54 Trust Deposit: Held in an interest-bearing FNB trust account for the benefit of the Tenant.\n4. CPA Cancellation: Tenant may cancel with 20 business days written notice subject to reasonable cancellation penalty.',
      1, 48
    );

    insertAgencyForm.run(
      uploaderId, uploaderName,
      'Exclusive Residential Letting & Management Mandate (PPRA)',
      'Lease & Mandate', 'Landlord Facing', 'v2.4',
      'PPRA_Exclusive_Letting_Mandate_v2.4.pdf', '310 KB',
      'Sole residential letting and monthly management mandate detailing commission structure, Section 54 trust handling, and maintenance auto-approval threshold.',
      'EXCLUSIVE RESIDENTIAL LETTING & MANAGEMENT MANDATE\n1. Appointment: Owner appoints PropPulse SA (PPRA FFC-2026-88412) as managing agent.\n2. Management Fee: Agreed percentage of gross monthly rental collected (excl. 15% VAT).\n3. Maintenance Threshold: Agent authorized to instruct vetted contractors up to owner auto-approve limit.\n4. FICA Compliance: Owner provides ID/Trust Resolution, Proof of Ownership, and Bank Verification Letter.',
      1, 34
    );

    insertAgencyForm.run(
      uploaderId, uploaderName,
      'TPN Credit Bureau & FICA Tenant Vetting Consent Form',
      'FICA & Vetting', 'Tenant Facing', 'v2.1',
      'TPN_FICA_Tenant_Consent_v2.1.pdf', '165 KB',
      'POPIA-compliant applicant consent form authorizing TPN credit bureau checks, employer verification, and previous landlord references.',
      'APPLICANT CONSENT FOR CREDIT, FICA & REFERENCE VERIFICATION (POPIA)\nI hereby authorize PropPulse SA to conduct credit inquiries via TPN Credit Bureau, verify my employment and net monthly income, and contact my current/previous landlord for rental payment history.',
      1, 61
    );

    insertAgencyForm.run(
      uploaderId, uploaderName,
      'Joint Ingoing & Outgoing Residential Inspection Checklist',
      'Inspections', 'All Agents', 'v1.8',
      'Joint_Residential_Inspection_Form_v1.8.pdf', '245 KB',
      'Room-by-room residential condition report per Section 5(3)(e) of the SA Rental Housing Act with sign-off blocks for Agent and Tenant.',
      'JOINT RESIDENTIAL PROPERTY INSPECTION REPORT\nSections: Entrance & Security | Lounge & Dining | Kitchen & Appliances | Bedrooms & BICs | Bathrooms & Geyser | Exterior, Garden & Parking | Meter Readings (Prepaid Electricity & Water).',
      1, 29
    );

    insertAgencyForm.run(
      uploaderId, uploaderName,
      '20-Business-Day CPA Breach & Arrears Notice Template',
      'Legal & Notices', 'Internal Compliance', 'v1.5',
      'CPA_20Day_Breach_Notice_Template_v1.5.pdf', '140 KB',
      'Formal Section 14 CPA statutory letter of demand for residential rental arrears exceeding 7 days.',
      'FORMAL 20-BUSINESS-DAY BREACH NOTICE (SECTION 14 CPA)\nPlease take notice that your rental account is in arrears. You are afforded 20 (twenty) business days from receipt hereof to remedy the breach in full, failing which the Landlord reserves the right to cancel the lease.',
      0, 19
    );

    insertAgencyForm.run(
      uploaderId, uploaderName,
      'Landlord Trust Account Payout & FICA Verification Form',
      'Financial & Trust', 'Landlord Facing', 'v1.3',
      'Landlord_FICA_Bank_Verification_v1.3.pdf', '190 KB',
      'Required onboarding sheet capturing verified South African bank details, tax reference, and monthly remittance preferences.',
      'LANDLORD TRUST REMITTANCE & FICA VERIFICATION\nAttach stamped bank confirmation letter (< 3 months old), certified ID / Trust Deed, and municipal rates account reference for monthly statement reconciliation.',
      0, 22
    );
  }

  // 2. Seed Agent Personal Forms (STRICTLY private to the agent who created them — Annelize id=1)
  const personalCount = db.prepare('SELECT COUNT(*) AS c FROM agent_personal_forms').get() as { c: number };
  if (personalCount.c === 0) {
    const agent1 = db.prepare("SELECT id FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;
    const landlord1 = db.prepare("SELECT id FROM users WHERE role = 'landlord' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;
    const tenant1 = db.prepare("SELECT id FROM users WHERE role = 'tenant' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;

    if (agent1 && landlord1 && tenant1) {
      const insertPersonal = db.prepare(`
        INSERT INTO agent_personal_forms (
          created_by_agent_id, target_user_id, target_role, title, category,
          file_name, file_size, form_content, tags
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertPersonal.run(
        agent1.id, landlord1.id, 'landlord',
        'Custom Renewal & Garden Service Addendum — Hendrik Botha',
        'Mandate Addendum',
        'Botha_Personal_Renewal_Addendum.pdf', '134 KB',
        'Private agent working form for Hendrik Botha: Agreed 7.5% escalation cap on renewal for Bayview Terraces units and preferred garden/pool contractor contact list.',
        'renewal,cap,preferred-landlord'
      );

      insertPersonal.run(
        agent1.id, tenant1.id, 'tenant',
        'Personal Pet & Key Handover Checklist — Thabo Mokoena',
        'Handover Checklist',
        'Mokoena_Key_Remote_Handover.pdf', '98 KB',
        '2x front security tags, 1x basement gate remote, 2x unit keys handed over. Prepaid electricity meter confirmed working at 420 kWh.',
        'keys,handover,private-note'
      );
    }
  }
}

export function balanceAgentPropertyAssignments(db: DatabaseSync): void {
  const annelize = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get() as { id: number; name: string } | undefined;
  const thabo = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get() as { id: number; name: string } | undefined;
  const marelize = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'marelize@proppulse.co.za'").get() as { id: number; name: string } | undefined;
  if (!annelize || !thabo || !marelize) return;

  // Give each agent 3 distinct residential properties with a mix of occupied & vacant units:
  // Annelize (Cape Town): Bayview Terraces, Foundry Residential Lofts, Claremont Heritage House
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Bayview Terraces', 'Foundry Residential Lofts', 'Claremont Heritage House')
  `).run(annelize.id);

  // Thabo (Johannesburg & Pretoria): Jacaranda Corner, Waterkloof Ridge Family Home, Dainfern Valley Residence
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Jacaranda Corner', 'Waterkloof Ridge Family Home', 'Dainfern Valley Residence')
  `).run(thabo.id);

  // Marelize (Coastal & Luxury Estates): Oakwood Estate, Constantia Oaks Homestead, Umhlanga Coastal Villa
  db.prepare(`
    UPDATE properties SET assigned_agent_id = ?
    WHERE name IN ('Oakwood Estate', 'Constantia Oaks Homestead', 'Umhlanga Coastal Villa')
  `).run(marelize.id);

  // Sync viewing agent_name to match the property's assigned agent
  db.prepare(`
    UPDATE property_viewings
    SET agent_name = COALESCE((SELECT u.name FROM properties p JOIN users u ON u.id = p.assigned_agent_id WHERE p.id = property_viewings.property_id), agent_name)
  `).run();

  // Seed work showcase entries for Thabo and Marelize if they don't have any yet
  const thaboWork = db.prepare('SELECT COUNT(*) AS c FROM agent_work_logs WHERE agent_id = ?').get(thabo.id) as { c: number };
  if (thaboWork.c === 0) {
    const pDain = db.prepare("SELECT id FROM properties WHERE name = 'Dainfern Valley Residence' LIMIT 1").get() as { id: number } | undefined;
    const pWat = db.prepare("SELECT id FROM properties WHERE name = 'Waterkloof Ridge Family Home' LIMIT 1").get() as { id: number } | undefined;
    const insertWork = db.prepare(`
      INSERT INTO agent_work_logs (agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome, hours_spent, work_date, visible_to_landlord, featured)
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    if (pDain) {
      insertWork.run(thabo.id, thabo.name, pDain.id, 'Lease Renewal', 'Dainfern Valley Annual HOA & Lease Review', 'Completed annual rental market benchmark and HOA compliance check with Molefe family.', 'Confirmed on-time R37,900/mo collection & renewal pipeline', 2.5, '2026-12-04');
    }
    if (pWat) {
      insertWork.run(thabo.id, thabo.name, pWat.id, 'Marketing Campaign', 'Waterkloof Ridge Executive Home Launch', 'Photographed 4-bed boomed residence and launched Property24 & LinkedIn campaign for relocating embassy families.', '6 qualified inquiries booked in first 48 hours', 3.0, '2026-12-06');
    }
  }

  const marelizeWork = db.prepare('SELECT COUNT(*) AS c FROM agent_work_logs WHERE agent_id = ?').get(marelize.id) as { c: number };
  if (marelizeWork.c === 0) {
    const pConst = db.prepare("SELECT id FROM properties WHERE name = 'Constantia Oaks Homestead' LIMIT 1").get() as { id: number } | undefined;
    const pUmh = db.prepare("SELECT id FROM properties WHERE name = 'Umhlanga Coastal Villa' LIMIT 1").get() as { id: number } | undefined;
    const insertWork = db.prepare(`
      INSERT INTO agent_work_logs (agent_id, agent_name, property_id, unit_id, work_type, title, description, outcome, hours_spent, work_date, visible_to_landlord, featured)
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    if (pConst) {
      insertWork.run(marelize.id, marelize.name, pConst.id, 'Property Viewing', 'Private Luxury Walkthroughs — Constantia Oaks', 'Hosted 3 pre-vetted corporate relocation viewings for 4-bed Constantia homestead with solar & borehole tour.', '2 hot corporate leads preparing FICA packs', 3.5, '2026-12-05');
    }
    if (pUmh) {
      insertWork.run(marelize.id, marelize.name, pUmh.id, 'Property Inspection', 'Pre-Letting Coastal Readiness Audit — Umhlanga Villa', 'Inspected ocean-facing decking, pool pump, and sea-air aluminium sliders ahead of summer lease launch.', 'Listing ready at R38,500/mo with zero snags', 2.0, '2026-12-06');
    }
  }
}

export function seedVerifiedDemoLandlord(db: DatabaseSync): void {
  let sophia = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'sophia@vanzylverified.co.za'").get() as { id: number } | undefined;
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
  }

  // Earlier demo seeding moved Claremont Heritage House and its lease onto Sophia.
  // Put that occupied house back on Dr. Gerhard Kruger; his December statement never moved.
  const kruger = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'gerhard@krugertrust.co.za'").get() as { id: number } | undefined;
  if (kruger && sophia) {
    const stolen = db.prepare("SELECT id FROM properties WHERE name = 'Claremont Heritage House' AND landlord_id = ?").get(sophia.id) as { id: number } | undefined;
    if (stolen) {
      db.prepare('UPDATE properties SET landlord_id = ? WHERE id = ?').run(kruger.id, stolen.id);
      db.prepare(`
        UPDATE leases SET landlord_id = ?
        WHERE landlord_id = ? AND unit_id IN (SELECT id FROM units WHERE property_id = ?)
      `).run(kruger.id, sophia.id, stolen.id);
    }
  }

  // Ensure all 5 mandatory onboarding forms exist and are already Verified & Accepted by her originating agent
  const agentRow = db.prepare(`
    SELECT ag.id, ag.name
    FROM properties p
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE p.landlord_id = ?
    ORDER BY p.id ASC
    LIMIT 1
  `).get(sophia.id) as { id: number; name: string } | undefined
    || (db.prepare("SELECT id, name FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get() as { id: number; name: string } | undefined);

  const agentId = agentRow?.id ?? null;
  const agentName = agentRow?.name ?? 'Annelize van der Merwe';

  const verifiedForms = [
    {
      form_key: 'letting_mandate',
      form_title: 'Signed Residential Letting & Management Mandate (PPRA)',
      description: 'Authorizes PropPulse SA to market, vet tenants, collect rental into our Section 54 trust account, and manage your property.',
      file_name: 'PPRA_Letting_Mandate_VanZylTrust_Signed.pdf',
      reference_note: 'Signed mandate on file for Claremont Heritage House (8% management fee).',
    },
    {
      form_key: 'fica_id_trust',
      form_title: 'Certified South African ID / Trust Resolution (FICA)',
      description: 'Certified copy of owner ID/Passport (and Trust Deed / Company CK resolution if owned by an entity).',
      file_name: 'FICA_ID_and_TrustDeed_IT4412_2019.pdf',
      reference_note: 'Master of the High Court Letters of Authority & certified trustee ID verified.',
    },
    {
      form_key: 'proof_of_ownership',
      form_title: 'Proof of Property Ownership / Municipal Rates Account',
      description: 'Latest municipal rates & taxes statement or title deed confirming legal ownership of the managed residential property.',
      file_name: 'CoCT_Rates_Statement_Claremont_Nov2026.pdf',
      reference_note: 'City of Cape Town municipal rates account matches Deed of Transfer.',
    },
    {
      form_key: 'bank_verification',
      form_title: 'Stamped Bank Account Confirmation Letter',
      description: 'Bank-stamped account verification (< 3 months old) required before monthly rental payouts can be disbursed.',
      file_name: 'FNB_PrivateWealth_BankConfirmation_8842.pdf',
      reference_note: 'Stamped FNB Private Wealth trust payout confirmation letter (< 30 days old).',
    },
    {
      form_key: 'tax_vat_confirmation',
      form_title: 'SARS Income Tax & POPIA Consent Form',
      description: 'Tax reference confirmation and signed POPIA data processing authorization for landlord statements and compliance.',
      file_name: 'SARS_TaxRef_and_POPIA_Consent_VanZyl.pdf',
      reference_note: 'SARS ref 9088341205 & POPIA owner processing consent signed.',
    },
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

export function seedVerifiedDemoTenant(db: DatabaseSync): void {
  const liam = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'liam.oconnor@atlanticdev.co.za'").get() as { id: number } | undefined;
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
  `).get(liam.id) as { id: number; name: string } | undefined
    || (db.prepare("SELECT id, name FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get() as { id: number; name: string } | undefined);

  const agentId = agentRow?.id ?? null;
  const agentName = agentRow?.name ?? 'Annelize van der Merwe';

  const verifiedForms = [
    {
      form_key: 'fica_id_passport',
      form_title: 'Certified South African ID / Passport (FICA)',
      description: 'Certified copy of your SA ID or valid passport & residency permit for FICA tenant verification.',
      file_name: 'FICA_ID_LiamOConnor_Certified.pdf',
      reference_note: 'Certified copy verified against original ID during viewing.',
    },
    {
      form_key: 'proof_of_income',
      form_title: 'Latest 3 Months Payslips & Employment Letter',
      description: 'Most recent 3 months payslips and employer confirmation letter verifying monthly net income.',
      file_name: 'AtlanticDev_Payslips_Sep_Nov2026_Liam.pdf',
      reference_note: 'Income ratio 3.4x monthly rent confirmed by HR.',
    },
    {
      form_key: 'bank_statements',
      form_title: '3 Months Bank-Stamped Statements',
      description: 'Official bank-stamped statements (< 3 months old) confirming salary deposits and affordability.',
      file_name: 'FNB_3Month_BankStatements_LiamOConnor.pdf',
      reference_note: 'Bank-stamped statements verified with zero returned debit orders.',
    },
    {
      form_key: 'signed_lease_agreement',
      form_title: 'Signed Residential Lease & House Rules',
      description: 'Countersigned residential lease agreement, deposit schedule, and body corporate / estate conduct rules.',
      file_name: 'Signed_Residential_Lease_Bayview_A204.pdf',
      reference_note: 'Countersigned lease and conduct rules filed.',
    },
    {
      form_key: 'popia_credit_consent',
      form_title: 'TPN Credit Check & POPIA Consent Form',
      description: 'Signed authorization for TPN credit/rental bureau vetting and POPIA personal data processing.',
      file_name: 'TPN_Credit_and_POPIA_Consent_Liam.pdf',
      reference_note: 'TPN score 89/100 (Good Standing) & POPIA consent signed.',
    },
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

export function seedSeeffHermanusAgency(db: DatabaseSync): void {
  // Ensure Seeff Hermanus agency_settings row (id = 2) with clean, blank-slate defaults
  const existingSettings = db.prepare('SELECT id FROM agency_settings WHERE id = 2').get();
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

  // Ensure Seeff Hermanus Agency Principal (agency_id = 2)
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

  // Ensure 5 Seeff Hermanus Rental Agents (agency_id = 2) with ZERO properties/data loaded
  const seeffAgents = [
    { name: 'Chanté Louw', email: 'chante@seeffhermanus.co.za', phone: '+27 82 610 2101', ffc: 'FFC-2026-HM-01', initials: 'CL' },
    { name: 'Francois Botha', email: 'francois@seeffhermanus.co.za', phone: '+27 82 610 2102', ffc: 'FFC-2026-HM-02', initials: 'FB' },
    { name: 'Zanele Dlamini', email: 'zanele@seeffhermanus.co.za', phone: '+27 82 610 2103', ffc: 'FFC-2026-HM-03', initials: 'ZD' },
    { name: 'Johan Visser', email: 'johan@seeffhermanus.co.za', phone: '+27 82 610 2104', ffc: 'FFC-2026-HM-04', initials: 'JV' },
    { name: 'Mariska Nel', email: 'mariska@seeffhermanus.co.za', phone: '+27 82 610 2105', ffc: 'FFC-2026-HM-05', initials: 'MN' },
  ];

  const checkAgent = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)');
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
