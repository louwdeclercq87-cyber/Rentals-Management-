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
    'tenant', 'Dawid Smit', 'dawid@capeartisanroasters.co.za', 'demo123', '+27 79 884 1205',
    '2021/339102/07', 'Verified', 'DS',
    'Cape Artisan Roasters (Pty) Ltd', '4120298311', 'Absa Business', '**** 1184', 0, 0,
    'Cape Artisan Roasters (Pty) Ltd', 145000, 'Annette Smit', '+27 79 884 1206'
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
    'tenant', 'Johan & Carla Steyn', 'accounts@steyndesign.co.za', 'demo123', '+27 83 221 7740',
    '2020/774123/07', 'Verified', 'JS',
    'Steyn Architecture Studio (Pty) Ltd', '4910283741', 'FNB Business', '**** 2044', 0, 0,
    'Steyn Architecture Studio', 110000, 'Carla Steyn', '+27 83 221 7741'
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
    hendrikId, 'Foundry Exchange', 'Mixed-Use', '118 Albert Road', 'Woodstock', 'Cape Town', 'Western Cape', '7925',
    'CCT-20938110', 'Foundry Precinct CID & Trustees', 5200, 8.5,
    '24/7 security gate; loading bay access via Barron Street roller shutter.'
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

  const uG01 = Number(insertUnit.run(foundryId, 'Shop G01', 'Commercial Retail', 0, 2, 3, 145, 32000, 64000, 'Occupied', '3-Phase Metered', 'Metered Recovery', 'Double-volume corner retail & roastery space with street frontage').lastInsertRowid);
  const u102F = Number(insertUnit.run(foundryId, 'Office 102', 'Commercial Office', 0, 2, 4, 118, 19500, 39000, 'Occupied', 'Metered Recovery', 'Metered Recovery', 'Industrial-chic studio office with fibre & backup inverter').lastInsertRowid);
  const u205F = Number(insertUnit.run(foundryId, 'Loft 205', 'Apartment', 1, 1, 1, 72, 15200, 30400, 'Under Application', 'Prepaid Meter', 'Metered Recovery', 'New York-style mixed-use live/work loft').lastInsertRowid);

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
  insertCoc.run(foundryId, uG01, 'Fire Safety COC', 'FS-CPT-3109', 'FireGuard Western Cape', '2024-11-10', '2026-11-10', 'Expired', 'Annual extinguisher & suppression service overdue — urgent renewal required.');
  insertCoc.run(foundryId, uG01, 'Gas COC', 'GCOC-SAQCC-5519', 'Peninsula Gas Safe', '2025-06-01', '2027-06-01', 'Valid', 'Commercial roaster gas line certified.');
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
    'LSE-2025-G01', uG01, dawidId, hendrikId, 'Commercial Lease', '2025-06-01', '2028-05-31',
    32000, 8.5, 1, 64000, 6.50, 6240.00, 'PP-TR-G01-FE', 'Active',
    null, null, 'Commercial 3-year lease; tenant responsible for internal extraction hood & grease trap servicing.'
  ).lastInsertRowid);

  const l4 = Number(insertLease.run(
    'LSE-2026-102F', u102F, johanId, hendrikId, 'Commercial Lease', '2026-03-01', '2028-02-28',
    19500, 8.0, 1, 39000, 6.50, 1901.25, 'PP-TR-102-FE', 'Active',
    null, null, 'Includes 4 covered bays and 100Mbps fibre backbone.'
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
    { leaseId: l3, tenantId: dawidId, code: 'G01', rent: 32000, elec: 3850, water: 980, refuse: 650 },
    { leaseId: l4, tenantId: johanId, code: '102F', rent: 19500, elec: 1420, water: 390, refuse: 410 },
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
        paid = 24000;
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
      ? (18500 + 730) + (16800 + 670) + 24000 + (19500 + 2220)
      : period === '2026-12'
      ? (18500 + 730) + (16800 + 670) + (19500 + 2220)
      : (18500 + 730) + (16800 + 670) + (32000 + 5480) + (19500 + 2220);
    const hFee = Math.round(hendrikGross * 0.085 * 100) / 100;
    const hVat = Math.round(hFee * 0.15 * 100) / 100;
    const hMaint = period === '2026-10' ? 1850 : 0;
    const hLevy = 8650;
    const hNet = Math.round((hendrikGross - hFee - hVat - hMaint - hLevy) * 100) / 100;
    const isDec = period === '2026-12';
    insertStmt.run(
      `STMT-HB-${pShort}`, hendrikId, period, hendrikGross, hFee, hVat, hMaint, hLevy, hNet,
      isDec ? 'Pending Payout' : 'Paid Out',
      isDec ? '' : `${period}-06`,
      isDec ? '' : `FNB-EFT-HB-${pShort}`,
      isDec ? 'Awaiting Shop G01 December rent clearance before final sweep.' : 'Monthly rental remittance settled to Botha Property Trust.'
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
  const cHvac = Number(insertContractor.run('Atlantic Air & Extraction', 'Marco Rossi', 'HVAC & Commercial', '+27 82 889 1122', 'service@atlanticair.co.za', 850, 4.9, 1).lastInsertRowid);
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
    'Roller Shutter Motor Slipping on Delivery Bay',
    'Rear loading bay electric shutter stops halfway when closing; manual override chain needed.',
    'Security & Locks', 'High', 'Reported',
    null, '', 'Not Required', '', null, 'Landlord', '',
    'Roastery open 06:30–16:00 Mon–Fri.', '2026-12-03 16:10:00', ''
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
    'Shop G01 December Arrears & Bayview Renewal', hendrikId, agentId, foundryId,
    'Hi Hendrik, quick update: we sent Liam O’Connor the 8% renewal offer for Apt 301 (R 19,980/mo). Also, Cape Artisan Roasters (Shop G01) still has R 13,480 outstanding from November — we issued a 7-Day Demand Notice.',
    1, 1, '2026-12-02 09:15:00'
  );
  insertMsg.run(
    'Shop G01 December Arrears & Bayview Renewal', hendrikId, hendrikId, foundryId,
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
    'Commercial Lease — Shop G01 Foundry Exchange', 'Lease Agreement', foundryId, l3, dawidId, 'both',
    'LSE-2025-G01_CapeArtisanRoasters.pdf', '2.1 MB',
    'COMMERCIAL PREMISES LEASE\nPremises: Shop G01, Foundry Exchange, 118 Albert Road, Woodstock\nTenant: Cape Artisan Roasters (Pty) Ltd (Reg 2021/339102/07)\nTerm: 36 Months (2025-06-01 to 2028-05-31) | Escalation: 8.5%\nRental: R 32,000.00/mo excl. metered utilities.',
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
}
