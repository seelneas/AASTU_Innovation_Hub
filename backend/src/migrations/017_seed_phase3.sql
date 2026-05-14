-- Phase 3 Seed Data
-- Prereqs: seed_test_users.js + migrations 001–016 must have run.
-- Safe to re-run (idempotent via ON CONFLICT / DELETE+INSERT pattern).

DO $$
DECLARE
  v_inv1_id         UUID;   -- innovator@aastu.edu.et   → startup AgriSense
  v_inv2_id         UUID;   -- innovator2@aastu.edu.et  → startup AquaWatch ET
  v_mentor_id       UUID;   -- mentor@aastu.edu.et
  v_coordinator_id  UUID;   -- coordinator@aastu.edu.et
  v_advisor_id      UUID;   -- advisor@aastu.edu.et  (ADV role)
  v_uil_id          UUID;   -- uil@aastu.edu.et
  v_vp_id           UUID;   -- vp@aastu.edu.et

  v_st1_id          UUID;   -- AgriSense startup
  v_st2_id          UUID;   -- AquaWatch ET startup

  v_conn1_id        UUID;   -- advisor connection for AgriSense
  v_conn2_id        UUID;   -- advisor connection for AquaWatch ET

  v_doc1_id         UUID;
  v_doc2_id         UUID;
  v_doc3_id         UUID;

  v_grant1_id       UUID;   -- 80k – approved (UIL)
  v_grant2_id       UUID;   -- 150k – forwarded to VP, pending approval
  v_grant3_id       UUID;   -- 50k  – just submitted, pending coordinator

BEGIN

  -- ── Resolve users ────────────────────────────────────────────────────────────
  SELECT id INTO v_inv1_id        FROM users WHERE email = 'innovator@aastu.edu.et';
  SELECT id INTO v_inv2_id        FROM users WHERE email = 'innovator2@aastu.edu.et';
  SELECT id INTO v_mentor_id      FROM users WHERE email = 'mentor@aastu.edu.et';
  SELECT id INTO v_coordinator_id FROM users WHERE email = 'coordinator@aastu.edu.et';
  SELECT id INTO v_advisor_id     FROM users WHERE email = 'advisor@aastu.edu.et';
  SELECT id INTO v_uil_id         FROM users WHERE email = 'uil@aastu.edu.et';
  SELECT id INTO v_vp_id          FROM users WHERE email = 'vp@aastu.edu.et';

  IF v_inv1_id IS NULL THEN
    RAISE EXCEPTION 'innovator@aastu.edu.et not found — run seed_test_users.js first.';
  END IF;
  IF v_advisor_id IS NULL THEN
    RAISE EXCEPTION 'advisor@aastu.edu.et not found — run seed_test_users.js first.';
  END IF;

  -- ── Resolve existing startups ─────────────────────────────────────────────
  SELECT id INTO v_st1_id FROM startups WHERE user_id = v_inv1_id LIMIT 1;
  SELECT id INTO v_st2_id FROM startups WHERE user_id = v_inv2_id LIMIT 1;

  IF v_st1_id IS NULL THEN
    RAISE EXCEPTION 'AgriSense startup not found — run migration 011 first.';
  END IF;

  -- ── Create AquaWatch ET startup if it doesn't exist ──────────────────────
  IF v_st2_id IS NULL AND v_inv2_id IS NOT NULL THEN
    DECLARE
      v_app2_id UUID;
    BEGIN
      SELECT id INTO v_app2_id FROM innovation_applications WHERE user_id = v_inv2_id LIMIT 1;

      IF v_app2_id IS NULL THEN
        INSERT INTO innovation_applications (
          user_id, full_name, university_name, school_college, department,
          phone_number, email_address, submission_date, year_of_study,
          project_title, short_summary, background_justification,
          general_objective, specific_objectives, application_area,
          methodology, expected_output, timeline_workplan, budget_materials,
          confirmation_checked, status, last_completed_step
        ) VALUES (
          v_inv2_id, 'Tigist Haile', 'AASTU', 'Electrical & Computing', 'Electrical Engineering',
          '0922334455', 'innovator2@aastu.edu.et', CURRENT_DATE - INTERVAL '60 days', '3rd',
          'Smart Water Quality Monitor',
          'Real-time IoT system for monitoring water quality in rural Ethiopia.',
          'Rural communities rely on unmonitored water sources, causing waterborne diseases.',
          'Develop a low-cost solar-powered water quality sensor network.',
          '1. Design sensor nodes. 2. Build LoRa mesh. 3. Build web dashboard.',
          'Environmental Technology', 'Iterative hardware-software co-design.',
          'Deployed sensor network in 3 pilot sites.', '12 months.',
          'Sensors: 15000 ETB, LoRa modules: 8000 ETB, Solar: 12000 ETB',
          true, 'approved', 6
        ) RETURNING id INTO v_app2_id;
      END IF;

      INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                            pipeline_stage, pipeline_status, notes, created_at, updated_at)
      VALUES (
        v_inv2_id, v_app2_id, 'AquaWatch ET', 'Tigist Haile', 'Electrical Engineering',
        'innovator2@aastu.edu.et', 4, 'incubating',
        'Recently admitted to incubation. Awaiting advisor connection and documents.',
        NOW() - INTERVAL '28 days', NOW() - INTERVAL '1 day'
      ) RETURNING id INTO v_st2_id;

      RAISE NOTICE 'Created AquaWatch ET startup inline (id: %)', v_st2_id;
    END;
  END IF;

  -- ── Clean previous phase 3 seed data (idempotent) ────────────────────────
  DELETE FROM grant_evidence    WHERE startup_id IN (v_st1_id, v_st2_id);
  DELETE FROM grant_requests    WHERE startup_id IN (v_st1_id, v_st2_id);
  DELETE FROM document_revision_history
    WHERE document_id IN (
      SELECT id FROM incubation_documents WHERE startup_id IN (v_st1_id, v_st2_id)
    );
  DELETE FROM incubation_documents WHERE startup_id IN (v_st1_id, v_st2_id);
  DELETE FROM advisor_connections  WHERE startup_id IN (v_st1_id, v_st2_id);
  UPDATE startups SET advisor_connection_id = NULL WHERE id IN (v_st1_id, v_st2_id);
  DELETE FROM advisor_profiles WHERE user_id = v_advisor_id;

  -- ── Advance startups to Incubation (pipeline_stage = 4) ──────────────────
  -- AgriSense → fully in incubation, all docs approved, grants partially used
  UPDATE startups
  SET pipeline_stage = 4,
      pipeline_status = 'incubating',
      grant_total = 500000,
      grant_used  = 80000,
      notes = 'Advanced to incubation track. Advisor assigned. First grant disbursed.',
      updated_at = NOW()
  WHERE id = v_st1_id;

  -- AquaWatch ET → ensure it's in incubation with correct grant columns
  UPDATE startups
  SET pipeline_stage = 4,
      pipeline_status = 'incubating',
      grant_total = 500000,
      grant_used  = 0,
      updated_at = NOW()
  WHERE id = v_st2_id;

  -- ── Advisor profile ───────────────────────────────────────────────────────
  INSERT INTO advisor_profiles (
    user_id, bio, expertise_areas, linkedin_url, institution, years_experience, is_available
  ) VALUES (
    v_advisor_id,
    'Senior lecturer in Computer Science with 10+ years of startup mentorship experience. Specializes in AI/ML applications for agriculture and fintech.',
    ARRAY['Artificial Intelligence', 'FinTech', 'AgriTech', 'Product Management', 'Business Development'],
    'https://linkedin.com/in/test-advisor',
    'Addis Ababa Science and Technology University',
    10,
    TRUE
  );

  -- ── Advisor connections ───────────────────────────────────────────────────
  -- AgriSense ↔ advisor: accepted (active relationship)
  INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, status, message, responded_at, created_at)
  VALUES (
    v_st1_id, v_advisor_id, v_inv1_id,
    'accepted',
    'Hi, I am working on an AI-powered crop disease detection system and would love your expertise in ML and AgriTech.',
    NOW() - INTERVAL '25 days',
    NOW() - INTERVAL '30 days'
  ) RETURNING id INTO v_conn1_id;

  -- AquaWatch ET ↔ advisor: pending (innovator just sent request)
  INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, status, message, created_at)
  VALUES (
    v_st2_id, v_advisor_id, v_inv2_id,
    'pending',
    'Our water quality monitoring project could benefit greatly from your IoT and hardware expertise.',
    NOW() - INTERVAL '2 days'
  ) RETURNING id INTO v_conn2_id;

  -- Link accepted connection to startup
  UPDATE startups SET advisor_connection_id = v_conn1_id WHERE id = v_st1_id;

  -- ── Incubation Documents – AgriSense (all 3 docs at different stages) ─────

  -- 1. Detailed Proposal → approved (both parties signed)
  INSERT INTO incubation_documents (
    startup_id, doc_type, status, form_data,
    advisor_signed, innovator_signed,
    advisor_signature_data, innovator_signature_data,
    mentor_id, submitted_at, approved_at
  ) VALUES (
    v_st1_id, 'detailed_proposal', 'approved',
    '{
      "title": "AI-Powered Crop Disease Detection System",
      "problem_statement": "Ethiopian smallholder farmers lose 30–40% of yields annually due to undetected crop diseases. Existing solutions require expensive expert consultation.",
      "proposed_solution": "A mobile app using computer vision (YOLOv8) to detect 15 crop diseases from smartphone photos, providing immediate treatment recommendations in Amharic.",
      "target_beneficiaries": "Smallholder farmers in Oromia and SNNPR regions; initially 500 pilot farmers in 5 woredas.",
      "methodology": "1. Collect 50,000 labeled crop disease images. 2. Train YOLOv8 model. 3. Build Flutter mobile app. 4. Partner with 5 agricultural extension offices. 5. Conduct field trials.",
      "expected_outcomes": "80% disease detection accuracy, 30% reduction in crop loss for pilot farmers, 500 active users by month 9.",
      "sustainability_plan": "Freemium model: basic detection free, premium advisory service at 50 ETB/month. Partner with agricultural cooperatives for institutional licensing.",
      "team_members": "Abebe Kebede (Lead, Software), Meron Alemu (ML Engineer), Dawit Tesfaye (UI/UX)",
      "timeline": "Month 1–3: Data collection & model training. Month 4–6: App development. Month 7–9: Field trials. Month 10–12: Scale-up."
    }'::JSONB,
    TRUE, TRUE,
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    v_mentor_id, NOW() - INTERVAL '20 days', NOW() - INTERVAL '15 days'
  ) RETURNING id INTO v_doc1_id;

  -- 2. Agreement Letter → approved
  INSERT INTO incubation_documents (
    startup_id, doc_type, status, form_data,
    advisor_signed, innovator_signed,
    mentor_id, submitted_at, approved_at
  ) VALUES (
    v_st1_id, 'agreement_letter', 'approved',
    '{
      "startup_name": "AgriSense",
      "founder_name": "Abebe Kebede",
      "advisor_name": "Test Advisor",
      "incubation_start_date": "2025-01-15",
      "incubation_end_date": "2026-01-14",
      "equity_percentage": "10",
      "profit_share_percentage": "10",
      "advisor_commitment_hours": "8",
      "milestones": "M1 (Month 3): Working ML model with 70% accuracy. M2 (Month 6): MVP app with 100 beta users. M3 (Month 9): 500 active users. M4 (Month 12): Revenue positive.",
      "termination_clause": "Either party may terminate with 30 days written notice. IP developed during the program remains with the startup; AASTU retains a non-exclusive license."
    }'::JSONB,
    TRUE, TRUE,
    v_mentor_id, NOW() - INTERVAL '18 days', NOW() - INTERVAL '14 days'
  ) RETURNING id INTO v_doc2_id;

  -- 3. Budget List → submitted, pending mentor review
  INSERT INTO incubation_documents (
    startup_id, doc_type, status, form_data,
    advisor_signed, innovator_signed,
    mentor_id, submitted_at
  ) VALUES (
    v_st1_id, 'budget_list', 'submitted',
    '{
      "materials": [
        {"item": "Cloud GPU compute (AWS EC2 p3.2xlarge)", "quantity": "1", "unit": "3-month subscription", "unit_price": "35000", "total": "35000"},
        {"item": "Field testing smartphones (Samsung A14)", "quantity": "10", "unit": "unit", "unit_price": "6500", "total": "65000"},
        {"item": "Camera lenses for macro crop photography", "quantity": "5", "unit": "unit", "unit_price": "3000", "total": "15000"},
        {"item": "Field visit travel expenses (5 woredas)", "quantity": "5", "unit": "trip", "unit_price": "2000", "total": "10000"}
      ],
      "services": [
        {"service": "Flutter developer (3 months contract)", "provider": "Freelance – Selamawit Tech", "cost": "45000"},
        {"service": "Agricultural domain expert advisory", "provider": "Dr. Almaz Bekele, Jimma University", "cost": "15000"},
        {"service": "App store publishing & legal fees", "provider": "Legal consultant", "cost": "5000"}
      ],
      "materials_total": "125000",
      "services_total": "65000",
      "grand_total": "190000",
      "notes": "First tranche request covers Months 4–6 of the implementation plan. Subsequent requests will be submitted upon verified use of this allocation."
    }'::JSONB,
    FALSE, TRUE,
    v_mentor_id, NOW() - INTERVAL '1 day'
  ) RETURNING id INTO v_doc3_id;

  -- Revision history: mentor requested revision on budget_list earlier
  INSERT INTO document_revision_history (document_id, changed_by, comment, created_at)
  VALUES (
    v_doc3_id, v_mentor_id,
    'Please provide a more detailed breakdown of the cloud compute costs and justify the 10-unit smartphone purchase. Also clarify whether the Flutter developer is an AASTU student or external hire.',
    NOW() - INTERVAL '5 days'
  );

  -- ── Grant Requests – AgriSense ────────────────────────────────────────────

  -- Grant 1: 80,000 ETB → approved by UIL (≤ 100k threshold)
  INSERT INTO grant_requests (
    startup_id, requested_by, amount, purpose, budget_breakdown,
    status, approver_id, approver_notes, approved_at, coordinator_forwarded_at, created_at
  ) VALUES (
    v_st1_id, v_inv1_id,
    80000,
    'Cloud computing infrastructure and initial data collection for ML model training (Months 1–3).',
    '{
      "items": [
        {"description": "AWS EC2 p3.2xlarge — 3 months", "amount": 35000},
        {"description": "Image labeling workforce (500 ETB × 60 days)", "amount": 30000},
        {"description": "Field data collection travel", "amount": 15000}
      ]
    }'::JSONB,
    'approved',
    v_uil_id,
    'Budget is justified and within the UIL approval threshold. Approved. Please submit receipts within 60 days.',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '12 days',
    NOW() - INTERVAL '15 days'
  ) RETURNING id INTO v_grant1_id;

  -- Grant 1 evidence: verified
  INSERT INTO grant_evidence (
    grant_request_id, startup_id, description, evidence_type,
    form_data, status, verified_by, verified_at, submitted_at
  ) VALUES (
    v_grant1_id, v_st1_id,
    'AWS invoice for p3.2xlarge instance July–September 2025, plus bank transfer receipt.',
    'bank_statement',
    '{
      "invoice_number": "AWS-ETH-2025-07-001",
      "amount_spent": "79850",
      "remaining_cash": "150",
      "bank_reference": "CBE-TXN-20250901-8847",
      "notes": "Slight underspend due to spot instance pricing. 150 ETB returned to account."
    }'::JSONB,
    'verified',
    v_mentor_id,
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '5 days'
  );

  -- Grant 2: 150,000 ETB → forwarded to VP (> 100k threshold), awaiting approval
  INSERT INTO grant_requests (
    startup_id, requested_by, amount, purpose, budget_breakdown,
    status, approver_notes, coordinator_forwarded_at, created_at
  ) VALUES (
    v_st1_id, v_inv1_id,
    150000,
    'Mobile app development, field trials across 5 woredas, and agricultural expert advisory fees (Months 4–6).',
    '{
      "items": [
        {"description": "Flutter developer contract — 3 months", "amount": 45000},
        {"description": "Field testing smartphones × 10", "amount": 65000},
        {"description": "Agricultural expert advisory", "amount": 15000},
        {"description": "App store & legal fees", "amount": 5000},
        {"description": "Macro lenses × 5", "amount": 15000},
        {"description": "Field travel — 5 woredas × 5 trips", "amount": 5000}
      ]
    }'::JSONB,
    'forwarded_vp',
    'Amount exceeds 100,000 ETB UIL threshold. Forwarded to VP Academic for approval. UIL review: budget appears justified for scale of activity.',
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '3 days'
  ) RETURNING id INTO v_grant2_id;

  -- Grant 3: AquaWatch ET – 50,000 ETB → pending coordinator action
  -- (AquaWatch is also in incubation, docs all approved)
  INSERT INTO incubation_documents (startup_id, doc_type, status, form_data, advisor_signed, innovator_signed, mentor_id, submitted_at, approved_at)
  VALUES
    (v_st2_id, 'detailed_proposal', 'approved',
     '{"title":"Smart Water Quality Monitor","problem_statement":"Rural communities rely on unmonitored water sources.","proposed_solution":"Solar-powered LoRa sensor network with web dashboard.","target_beneficiaries":"3 pilot rural communities, Oromia region.","methodology":"Design → Build → Deploy → Monitor.","expected_outcomes":"Real-time data for 3 sites, 95% uptime.","sustainability_plan":"Sell data subscriptions to water utilities at 500 ETB/month/site.","team_members":"Tigist Haile (Lead), Amir Seid (Electronics)","timeline":"Month 1–3: Hardware. Month 4–6: Software. Month 7–12: Deployment."}'::JSONB,
     TRUE, TRUE, v_mentor_id, NOW() - INTERVAL '12 days', NOW() - INTERVAL '8 days'),
    (v_st2_id, 'agreement_letter', 'approved',
     '{"startup_name":"AquaWatch ET","founder_name":"Tigist Haile","advisor_name":"Test Advisor","incubation_start_date":"2025-02-01","incubation_end_date":"2026-01-31","equity_percentage":"10","profit_share_percentage":"10","advisor_commitment_hours":"6","milestones":"M1: Hardware prototype. M2: Software dashboard. M3: 3-site deployment.","termination_clause":"30 days notice. IP with startup."}'::JSONB,
     TRUE, TRUE, v_mentor_id, NOW() - INTERVAL '10 days', NOW() - INTERVAL '7 days'),
    (v_st2_id, 'budget_list', 'approved',
     '{"materials":[{"item":"LoRa sensor nodes","quantity":"12","unit":"unit","unit_price":"2500","total":"30000"},{"item":"Solar panels (10W)","quantity":"6","unit":"unit","unit_price":"1800","total":"10800"}],"services":[{"service":"PCB fabrication","provider":"Addis Electronics","cost":"9200"}],"materials_total":"40800","services_total":"9200","grand_total":"50000","notes":"Initial hardware procurement for 3 pilot sites."}'::JSONB,
     TRUE, TRUE, v_mentor_id, NOW() - INTERVAL '8 days', NOW() - INTERVAL '5 days');

  UPDATE advisor_connections SET status = 'accepted', responded_at = NOW() - INTERVAL '20 days' WHERE id = v_conn2_id;
  UPDATE startups SET advisor_connection_id = v_conn2_id, grant_used = 0 WHERE id = v_st2_id;

  -- AquaWatch grant: pending (coordinator not yet forwarded)
  INSERT INTO grant_requests (
    startup_id, requested_by, amount, purpose, budget_breakdown, status, created_at
  ) VALUES (
    v_st2_id, v_inv2_id,
    50000,
    'LoRa sensor nodes, solar panels, and PCB fabrication for 3 pilot deployment sites.',
    '{"items":[{"description":"LoRa sensor nodes × 12","amount":30000},{"description":"Solar panels × 6","amount":10800},{"description":"PCB fabrication","amount":9200}]}'::JSONB,
    'pending',
    NOW() - INTERVAL '6 hours'
  ) RETURNING id INTO v_grant3_id;

  -- ── Notifications for all actors ─────────────────────────────────────────
  INSERT INTO notifications (user_id, title, message, type, created_at) VALUES
    (v_inv1_id, 'Grant Approved — 80,000 ETB',
     'Your grant request of 80,000 ETB has been approved by UIL. Please submit spending evidence within 60 days.',
     'success', NOW() - INTERVAL '10 days'),
    (v_inv1_id, 'Grant Forwarded to VP',
     'Your 150,000 ETB grant request has been forwarded to the VP Academic for approval.',
     'info', NOW() - INTERVAL '1 day'),
    (v_inv1_id, 'Document: Budget List — Revision Requested',
     'Your mentor has requested revisions on your Budget List. Please review and resubmit.',
     'warning', NOW() - INTERVAL '5 days'),
    (v_advisor_id, 'New Connection Request',
     'AquaWatch ET (Tigist Haile) has sent you an advisor connection request.',
     'info', NOW() - INTERVAL '2 days'),
    (v_mentor_id, 'Document Submitted for Review',
     'AgriSense has submitted their Budget List for your review.',
     'info', NOW() - INTERVAL '1 day'),
    (v_uil_id, 'Grant Request Pending Review',
     'AquaWatch ET has submitted a 50,000 ETB grant request awaiting your review.',
     'info', NOW() - INTERVAL '6 hours'),
    (v_vp_id, 'Large Grant Awaiting VP Approval',
     'AgriSense has submitted a 150,000 ETB grant request that requires VP-level approval.',
     'warning', NOW() - INTERVAL '1 day');

  RAISE NOTICE '✓ Phase 3 seed complete.';
  RAISE NOTICE '  AgriSense  (innovator@aastu.edu.et)  → pipeline_stage=4, advisor connected, 2 docs approved, 1 budget submitted, 1 grant approved + 1 forwarded VP';
  RAISE NOTICE '  AquaWatch  (innovator2@aastu.edu.et) → pipeline_stage=4, advisor connected, all 3 docs approved, 1 grant pending';
  RAISE NOTICE '  Advisor    (advisor@aastu.edu.et)    → profile set, 1 pending connection request (AquaWatch)';
  RAISE NOTICE '  UIL        (uil@aastu.edu.et)        → 1 pending grant (50k AquaWatch)';
  RAISE NOTICE '  VP         (vp@aastu.edu.et)         → 1 pending grant (150k AgriSense)';
  RAISE NOTICE '  Mentor     (mentor@aastu.edu.et)     → 1 budget doc pending review';

END $$;
