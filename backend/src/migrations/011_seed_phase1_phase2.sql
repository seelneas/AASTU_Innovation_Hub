-- 011_seed_phase1_phase2.sql
-- Real seed data for testing Phase 1 (Application Selection) and
-- Phase 2 (Prototyping) end-to-end. Idempotent — safe to re-run.
--
-- Credentials for all users created here: Test@1234
-- (bcrypt hash from seed 008, rounds=12)

DO $$
DECLARE
  -- Staff
  v_coordinator_id UUID;
  v_mentor_id      UUID;   -- mentor@aastu.edu.et   (Software Engineering)
  v_mentor2_id     UUID;   -- mentor1@aastu.edu.et  → updated to Electrical Engineering

  -- Innovators
  v_inv1_id UUID;  -- innovator@aastu.edu.et  (Software Engineering)
  v_inv2_id UUID;  -- innovator2@aastu.edu.et (Electrical Engineering)
  v_inv3_id UUID;  -- innovator3@aastu.edu.et (Civil Engineering)
  v_inv4_id UUID;  -- innovator4@aastu.edu.et (Chemical Engineering)
  v_inv5_id UUID;  -- innovator5@aastu.edu.et (Mechanical Engineering)

  -- Phase 1
  v_window_id UUID;
  v_app1_id   UUID;   -- Smart Agriculture IoT  – under_review
  v_app2_id   UUID;   -- Smart Water Quality    – submitted (fresh)
  v_app3_id   UUID;   -- Campus AR Navigation   – revision_requested (1 used)
  v_app4_id   UUID;   -- Enset Packaging        – rejected (2 used, limit hit)
  v_app5_id   UUID;   -- Crop Disease AI        – approved

  -- Phase 2
  v_st1_id      UUID;   -- AgriSense (inv1)
  v_st2_id      UUID;   -- AquaWatch ET (inv2)
  v_rubric1_id  UUID;   -- Prototyping Progress Rubric
  v_rubric2_id  UUID;   -- Demo Day Judging Rubric
  v_evt_train   UUID;
  v_evt_workshop UUID;
  v_evt_demo    UUID;

BEGIN

  -- ── Fetch required staff users ──────────────────────────────────────────
  SELECT id INTO v_coordinator_id FROM users WHERE email = 'coordinator@aastu.edu.et';
  SELECT id INTO v_mentor_id      FROM users WHERE email = 'mentor@aastu.edu.et';
  SELECT id INTO v_inv1_id        FROM users WHERE email = 'innovator@aastu.edu.et';

  IF v_coordinator_id IS NULL THEN
    RAISE EXCEPTION 'coordinator@aastu.edu.et not found. Run seed_test_users.js first.';
  END IF;
  IF v_mentor_id IS NULL THEN
    RAISE EXCEPTION 'mentor@aastu.edu.et not found. Run seed_test_users.js first.';
  END IF;
  IF v_inv1_id IS NULL THEN
    RAISE EXCEPTION 'innovator@aastu.edu.et not found. Run 006_seed_innovator_data.sql first.';
  END IF;

  -- ── Promote mentor1 to cover Electrical Engineering ─────────────────────
  UPDATE users
  SET    full_name  = 'Dr. Mulugeta Wolde',
         department = 'Electrical Engineering',
         college    = 'Electrical & Computing',
         is_verified = true
  WHERE  email = 'mentor1@aastu.edu.et';

  SELECT id INTO v_mentor2_id FROM users WHERE email = 'mentor1@aastu.edu.et';

  IF v_mentor2_id IS NULL THEN
    RAISE EXCEPTION 'mentor1@aastu.edu.et not found. Run seed_test_users.js first.';
  END IF;

  -- ── Create innovator users 2–5 (idempotent) ─────────────────────────────
  INSERT INTO users (email, password_hash, full_name, role, is_verified, is_active, department, college)
  VALUES
    ('innovator2@aastu.edu.et',
     '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
     'Tigist Haile', 'STU', true, true, 'Electrical Engineering', 'Electrical & Computing'),
    ('innovator3@aastu.edu.et',
     '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
     'Dawit Mekonen', 'STU', true, true, 'Civil Engineering', 'Civil & Environmental'),
    ('innovator4@aastu.edu.et',
     '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
     'Hana Tesfaye', 'STU', true, true, 'Chemical Engineering', 'Chemical & Bio'),
    ('innovator5@aastu.edu.et',
     '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
     'Yonas Girma', 'STU', true, true, 'Mechanical Engineering', 'Mechanical & Industrial')
  ON CONFLICT (email) DO UPDATE SET
    full_name   = EXCLUDED.full_name,
    role        = 'STU',
    is_verified = true,
    department  = EXCLUDED.department,
    college     = EXCLUDED.college;

  SELECT id INTO v_inv2_id FROM users WHERE email = 'innovator2@aastu.edu.et';
  SELECT id INTO v_inv3_id FROM users WHERE email = 'innovator3@aastu.edu.et';
  SELECT id INTO v_inv4_id FROM users WHERE email = 'innovator4@aastu.edu.et';
  SELECT id INTO v_inv5_id FROM users WHERE email = 'innovator5@aastu.edu.et';

  -- ── Clean previous Phase 1 / 2 seed data (idempotent) ───────────────────
  DELETE FROM demo_day_results    WHERE event_id IN (SELECT id FROM events WHERE organizer_id = v_coordinator_id);
  DELETE FROM event_registrations WHERE event_id IN (SELECT id FROM events WHERE organizer_id IN (v_coordinator_id, v_mentor_id));
  DELETE FROM rubric_assessments  WHERE mentor_id IN (v_mentor_id, v_mentor2_id);
  DELETE FROM resource_requests   WHERE requested_by IN (v_inv1_id, v_inv2_id, v_inv3_id, v_inv4_id, v_inv5_id);
  DELETE FROM events              WHERE organizer_id IN (v_coordinator_id, v_mentor_id);
  DELETE FROM evaluation_rubrics  WHERE created_by = v_coordinator_id;
  DELETE FROM mentor_assignments  WHERE mentor_id IN (v_mentor_id, v_mentor2_id);
  DELETE FROM startups            WHERE user_id IN (v_inv1_id, v_inv2_id) AND name IN ('AgriSense', 'AquaWatch ET');
  DELETE FROM application_windows WHERE created_by = v_coordinator_id;
  DELETE FROM innovation_applications WHERE user_id IN (v_inv2_id, v_inv3_id, v_inv4_id, v_inv5_id);
  DELETE FROM notifications WHERE user_id IN (v_inv2_id, v_inv3_id, v_inv4_id, v_inv5_id)
                              OR (user_id = v_mentor2_id AND title LIKE '%Assigned%');

  -- ════════════════════════════════════════════════════════════════════════
  -- PHASE 1 — APPLICATION SELECTION
  -- ════════════════════════════════════════════════════════════════════════

  -- Application Window: opened 7 days ago, closes in 30 days, capped at 10
  INSERT INTO application_windows (open_date, close_date, max_projects, is_active, created_by)
  VALUES (
    NOW() - INTERVAL '7 days',
    NOW() + INTERVAL '30 days',
    10, TRUE, v_coordinator_id
  )
  RETURNING id INTO v_window_id;

  -- ── App 1: innovator@aastu.edu.et — already under_review from seed 006 ──
  SELECT id INTO v_app1_id
  FROM innovation_applications
  WHERE user_id = v_inv1_id AND project_title = 'Smart Agriculture IoT System'
  LIMIT 1;

  -- ── App 2: Tigist — fresh submission ─────────────────────────────────────
  INSERT INTO innovation_applications (
    user_id, full_name, university_name, school_college, department,
    phone_number, email_address, submission_date, year_of_study,
    project_title, short_summary, background_justification, general_objective,
    specific_objectives, application_area, methodology, expected_output,
    timeline_workplan, budget_materials, confirmation_checked, status, last_completed_step
  ) VALUES (
    v_inv2_id, 'Tigist Haile', 'AASTU', 'Electrical & Computing', 'Electrical Engineering',
    '0922334455', 'innovator2@aastu.edu.et', CURRENT_DATE - INTERVAL '3 days', '3rd',
    'Smart Water Quality Monitor',
    'Real-time IoT system monitoring water quality parameters across rural Ethiopia.',
    'Rural communities depend on unmonitored water sources, causing rampant waterborne diseases.',
    'Develop a low-cost, solar-powered water quality sensor network with SMS alerts.',
    '1. Design sensor nodes  2. Build LoRa mesh network  3. Deploy web dashboard',
    'Environmental Technology',
    'Iterative hardware-software co-design with field validation in 3 pilot villages.',
    'Solar-powered sensor network deployed at 3 sites with real-time web and SMS alerts.',
    'Months 1–3: hardware; Months 4–8: software; Months 9–12: deployment.',
    'Sensors: 15 000 ETB  LoRa modules: 8 000 ETB  Solar panels: 12 000 ETB',
    TRUE, 'submitted', 6
  ) RETURNING id INTO v_app2_id;

  -- ── App 3: Dawit — revision_requested, 1 resubmission already used ───────
  INSERT INTO innovation_applications (
    user_id, full_name, university_name, school_college, department,
    phone_number, email_address, submission_date, year_of_study,
    project_title, short_summary, background_justification, general_objective,
    specific_objectives, application_area, methodology, expected_output,
    timeline_workplan, budget_materials, confirmation_checked, status, last_completed_step,
    reviewer_notes, reviewed_by, reviewed_at, resubmission_count
  ) VALUES (
    v_inv3_id, 'Dawit Mekonen', 'AASTU', 'Civil & Environmental', 'Civil Engineering',
    '0933445566', 'innovator3@aastu.edu.et', CURRENT_DATE - INTERVAL '10 days', '4th',
    'Campus AR Navigation System',
    'Augmented reality app to help students navigate the AASTU campus in real-time.',
    'First-year students waste significant time finding buildings on the large campus.',
    'Build an AR navigation app with indoor positioning for AASTU.',
    '1. Map all campus buildings  2. Implement AR overlay  3. Add indoor positioning',
    'Educational Technology',
    'Agile sprints with biweekly user testing sessions with 20 student testers.',
    'Cross-platform mobile app achieving 95% location accuracy indoors and outdoors.',
    'Months 1–4: mapping & AR core; Months 5–7: indoor positioning; Month 8–9: launch.',
    'Dev tools license: 5 000 ETB  Test devices (x4): 8 000 ETB  Server: 3 000 ETB',
    TRUE, 'revision_requested', 6,
    'Please expand on the indoor positioning technology stack (BLE beacons vs. Wi-Fi RTT vs. visual SLAM) and provide accuracy benchmarks from existing literature. Also include a risk mitigation plan for poor lighting conditions.',
    v_mentor_id, NOW() - INTERVAL '5 days',
    1
  ) RETURNING id INTO v_app3_id;

  -- ── App 4: Hana — rejected after exhausting both resubmissions ───────────
  INSERT INTO innovation_applications (
    user_id, full_name, university_name, school_college, department,
    phone_number, email_address, submission_date, year_of_study,
    project_title, short_summary, background_justification, general_objective,
    specific_objectives, application_area, methodology, expected_output,
    timeline_workplan, budget_materials, confirmation_checked, status, last_completed_step,
    reviewer_notes, reviewed_by, reviewed_at, resubmission_count
  ) VALUES (
    v_inv4_id, 'Hana Tesfaye', 'AASTU', 'Chemical & Bio', 'Chemical Engineering',
    '0944556677', 'innovator4@aastu.edu.et', CURRENT_DATE - INTERVAL '25 days', '5th/MSc/PhD',
    'Enset-Based Biodegradable Packaging',
    'Manufacturing biodegradable packaging from enset fiber agricultural waste.',
    'Plastic pollution is acute in Ethiopia; enset processing creates vast fiber waste.',
    'Develop a scalable, ISO-compliant process for enset-fiber biodegradable packaging.',
    '1. Extract and process enset fiber  2. Formulate bio-composites  3. Pilot production',
    'Agri-Tech / Green Manufacturing',
    'Experimental R&D with iterative pilot-scale production trials.',
    'ISO-compliant biodegradable packaging samples ready for commercial testing.',
    'Months 1–6: R&D; Months 7–12: pilot; Months 13–18: scale-up.',
    'Lab materials: 45 000 ETB  Equipment rental: 30 000 ETB  Testing: 10 000 ETB',
    TRUE, 'rejected', 6,
    'Maximum resubmissions (2) reached. Auto-rejected. Across all 3 submissions the commercial scalability plan remained insufficient — no unit economics, no supply-chain sourcing plan for raw enset fiber at scale.',
    v_mentor_id, NOW() - INTERVAL '3 days',
    2
  ) RETURNING id INTO v_app4_id;

  -- ── App 5: Yonas — approved ───────────────────────────────────────────────
  INSERT INTO innovation_applications (
    user_id, full_name, university_name, school_college, department,
    phone_number, email_address, submission_date, year_of_study,
    project_title, short_summary, background_justification, general_objective,
    specific_objectives, application_area, methodology, expected_output,
    timeline_workplan, budget_materials, confirmation_checked, status, last_completed_step,
    reviewer_notes, reviewed_by, reviewed_at
  ) VALUES (
    v_inv5_id, 'Yonas Girma', 'AASTU', 'Mechanical & Industrial', 'Mechanical Engineering',
    '0955667788', 'innovator5@aastu.edu.et', CURRENT_DATE - INTERVAL '20 days', '4th',
    'AI-Powered Crop Disease Detection',
    'Mobile app using computer vision to detect crop diseases from a single leaf photo.',
    'Ethiopian smallholder farmers lose 30% of crops to diseases caught too late.',
    'Build and deploy a CNN model identifying 15 common Ethiopian crop diseases.',
    '1. Curate 10 000-image Ethiopian crop dataset  2. Train ResNet-50  3. Deploy mobile app',
    'Agriculture / AI',
    'Transfer learning on ResNet-50 fine-tuned on locally collected field images.',
    'Android app achieving >92% top-1 accuracy across 15 crop disease classes.',
    'Months 1–4: data collection & training; Months 5–8: app; Months 9–12: field deployment.',
    'GPU cloud credits: 20 000 ETB  Field data collection: 15 000 ETB  App dev: 8 000 ETB',
    TRUE, 'approved', 6,
    'Excellent technical execution plan. Strong dataset strategy. Approved for prototyping.',
    v_mentor_id, NOW() - INTERVAL '10 days'
  ) RETURNING id INTO v_app5_id;

  -- ── Mentor Assignments ──────────────────────────────────────────────────
  -- mentor@aastu.edu.et → App1 (Software Eng), App3 (Civil — no Civ mentor; fallback), App4, App5
  IF v_app1_id IS NOT NULL THEN
    INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
    VALUES (v_app1_id, v_mentor_id, NULL, TRUE)
    ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor_id, assigned_at = NOW();
    UPDATE innovation_applications SET assigned_mentor_id = v_mentor_id WHERE id = v_app1_id;
  END IF;

  -- mentor1 (Electrical Eng) → App2
  INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
  VALUES (v_app2_id, v_mentor2_id, NULL, TRUE)
  ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor2_id, assigned_at = NOW();
  UPDATE innovation_applications SET assigned_mentor_id = v_mentor2_id WHERE id = v_app2_id;

  -- mentor → App3 (Civil has no dedicated mentor; coordinator was notified to assign manually)
  INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
  VALUES (v_app3_id, v_mentor_id, v_coordinator_id, TRUE)
  ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor_id, assigned_at = NOW(), assigned_by = v_coordinator_id;
  UPDATE innovation_applications SET assigned_mentor_id = v_mentor_id WHERE id = v_app3_id;

  -- mentor → App4 (rejected, but assignment record still exists)
  INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
  VALUES (v_app4_id, v_mentor_id, NULL, TRUE)
  ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor_id, assigned_at = NOW();
  UPDATE innovation_applications SET assigned_mentor_id = v_mentor_id WHERE id = v_app4_id;

  -- mentor → App5 (approved)
  INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
  VALUES (v_app5_id, v_mentor_id, NULL, TRUE)
  ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor_id, assigned_at = NOW();
  UPDATE innovation_applications SET assigned_mentor_id = v_mentor_id WHERE id = v_app5_id;

  -- ── Phase 1 notifications ────────────────────────────────────────────────
  INSERT INTO notifications (user_id, type, title, message, link, is_read) VALUES
    (v_mentor_id,  'info',    'New Application Assigned',
     'You have been assigned to review "Smart Agriculture IoT System".',
     '/dashboard/mentor', false),
    (v_inv1_id,    'info',    'Mentor Assigned',
     'A mentor has been assigned to review your application "Smart Agriculture IoT System".',
     '/dashboard/innovator', false),
    (v_mentor2_id, 'info',    'New Application Assigned',
     'You have been assigned to review "Smart Water Quality Monitor".',
     '/dashboard/mentor', false),
    (v_inv2_id,    'success', 'Application Submitted',
     'Your application "Smart Water Quality Monitor" was submitted and is now under review.',
     '/dashboard/innovator', false),
    (v_inv3_id,    'warning', 'Revision Requested',
     'Your application "Campus AR Navigation System" requires revisions (1 of 2 resubmissions used).',
     '/dashboard/innovator', false),
    (v_inv4_id,    'error',   'Application Rejected',
     'Your application "Enset-Based Biodegradable Packaging" was rejected after the maximum number of resubmissions.',
     '/dashboard/innovator', false),
    (v_inv5_id,    'success', 'Application Approved!',
     'Congratulations! Your application "AI-Powered Crop Disease Detection" has been approved for the prototyping stage.',
     '/dashboard/innovator', false),
    (v_coordinator_id, 'warning', 'Manual Mentor Assignment Required',
     'No mentor found for Civil Engineering. Please manually assign a mentor to "Campus AR Navigation System".',
     '/dashboard/coordinator', false);

  -- ════════════════════════════════════════════════════════════════════════
  -- PHASE 2 — PROTOTYPING STAGE
  -- ════════════════════════════════════════════════════════════════════════

  -- Advance App1 to approved so it can become a startup (if still under_review)
  UPDATE innovation_applications
  SET    status       = 'approved',
         reviewed_by  = v_mentor_id,
         reviewed_at  = NOW() - INTERVAL '40 days',
         reviewer_notes = 'Strong technical approach. Approved for prototyping stage.'
  WHERE  id = v_app1_id AND status = 'under_review';

  -- ── Prototyping Startups ─────────────────────────────────────────────────

  INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                        pipeline_stage, pipeline_status, notes, created_at, updated_at)
  VALUES (
    v_inv1_id, v_app1_id, 'AgriSense', 'Abebe Kebede', 'Software Engineering',
    'innovator@aastu.edu.et', 2, 'prototyping',
    'Prototype phase started. Electronics lab access granted. Field trial at AASTU experimental farm scheduled for Month 3.',
    NOW() - INTERVAL '35 days', NOW() - INTERVAL '2 days'
  ) RETURNING id INTO v_st1_id;

  INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                        pipeline_stage, pipeline_status, notes, created_at, updated_at)
  VALUES (
    v_inv2_id, v_app2_id, 'AquaWatch ET', 'Tigist Haile', 'Electrical Engineering',
    'innovator2@aastu.edu.et', 2, 'prototyping',
    'LoRa mesh prototype assembled. Field validation at Akaki River planned for Month 3.',
    NOW() - INTERVAL '28 days', NOW() - INTERVAL '1 day'
  ) RETURNING id INTO v_st2_id;

  -- ── Evaluation Rubrics ───────────────────────────────────────────────────

  INSERT INTO evaluation_rubrics (name, phase, criteria, created_by, is_active)
  VALUES (
    'Prototyping Progress Rubric',
    'prototyping',
    '[
      {"name": "Technical Execution", "weight": 30, "description": "Quality and completeness of the technical implementation"},
      {"name": "Innovation",          "weight": 25, "description": "Novelty and creative problem-solving approach"},
      {"name": "Market Potential",    "weight": 20, "description": "Viability and size of the addressable market"},
      {"name": "Team Collaboration",  "weight": 15, "description": "Teamwork, communication, and milestone management"},
      {"name": "Documentation",       "weight": 10, "description": "Quality of progress reports and technical documentation"}
    ]'::JSONB,
    v_coordinator_id, TRUE
  ) RETURNING id INTO v_rubric1_id;

  INSERT INTO evaluation_rubrics (name, phase, criteria, created_by, is_active)
  VALUES (
    'Demo Day Judging Rubric',
    'prototyping',
    '[
      {"name": "Presentation Quality",    "weight": 20, "description": "Clarity, confidence, and structure of the pitch"},
      {"name": "Technical Depth",         "weight": 25, "description": "Depth of technical understanding and working prototype"},
      {"name": "Problem-Solution Fit",    "weight": 25, "description": "How precisely the solution addresses the defined problem"},
      {"name": "Impact & Scalability",    "weight": 20, "description": "Potential social/economic impact and ability to scale"},
      {"name": "Feasibility",             "weight": 10, "description": "Realistic path to commercialization"}
    ]'::JSONB,
    v_coordinator_id, TRUE
  ) RETURNING id INTO v_rubric2_id;

  -- ── Rubric Assessments ───────────────────────────────────────────────────
  -- Weights: Tech=30 Innov=25 Market=20 Team=15 Docs=10
  -- weighted_score = sum(score_i * weight_i / 100)

  -- AgriSense Month 1  [3,4,4,3,2] → 0.90+1.00+0.80+0.45+0.20 = 3.35
  INSERT INTO rubric_assessments (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, submitted_at)
  VALUES (
    v_rubric1_id, v_st1_id, v_mentor_id, 'Month 1',
    '[
      {"criterion_name": "Technical Execution", "score": 3, "comment": "Sensor nodes built; calibration drift on moisture readings needs fixing."},
      {"criterion_name": "Innovation",          "score": 4, "comment": "Creative mesh approach using LoRa at sub-GHz is well-suited for rural range."},
      {"criterion_name": "Market Potential",    "score": 4, "comment": "80% of Ethiopia is agricultural — massive addressable market."},
      {"criterion_name": "Team Collaboration",  "score": 3, "comment": "Sprint cadence established; task delegation still uneven."},
      {"criterion_name": "Documentation",       "score": 2, "comment": "Progress log incomplete. Must be updated weekly before Month 2."}
    ]'::JSONB,
    3.35, 'Solid foundation. Fix sensor calibration and improve documentation before Month 2.',
    NOW() - INTERVAL '28 days'
  );

  -- AgriSense Month 2  [4,4,4,4,3] → 1.20+1.00+0.80+0.60+0.30 = 3.90
  INSERT INTO rubric_assessments (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, submitted_at)
  VALUES (
    v_rubric1_id, v_st1_id, v_mentor_id, 'Month 2',
    '[
      {"criterion_name": "Technical Execution", "score": 4, "comment": "Calibration resolved. Mobile dashboard prototype functional and tested."},
      {"criterion_name": "Innovation",          "score": 4, "comment": "Smart drought-alert algorithm adds significant practical value."},
      {"criterion_name": "Market Potential",    "score": 4, "comment": "Discussions with two local agricultural NGOs for pilot partnership."},
      {"criterion_name": "Team Collaboration",  "score": 4, "comment": "Clear sprint structure, milestone tracking improved significantly."},
      {"criterion_name": "Documentation",       "score": 3, "comment": "Monthly report submitted on time; needs more technical depth on algorithm."}
    ]'::JSONB,
    3.90, 'Excellent progress. On track for Demo Day. Focus on field-trial data for Month 3.',
    NOW() - INTERVAL '14 days'
  );

  -- AgriSense Month 3  [5,5,4,4,4] → 1.50+1.25+0.80+0.60+0.40 = 4.55
  INSERT INTO rubric_assessments (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, submitted_at)
  VALUES (
    v_rubric1_id, v_st1_id, v_mentor_id, 'Month 3',
    '[
      {"criterion_name": "Technical Execution", "score": 5, "comment": "Full prototype deployed at AASTU experimental farm. 98.2% uptime over 3 weeks."},
      {"criterion_name": "Innovation",          "score": 5, "comment": "Predictive irrigation algorithm outperforms commercial baselines by 14%."},
      {"criterion_name": "Market Potential",    "score": 4, "comment": "3 NGO partnerships signed; government Agriculture Bureau expressed interest."},
      {"criterion_name": "Team Collaboration",  "score": 4, "comment": "Excellent coordination. Demo Day dry-run completed successfully."},
      {"criterion_name": "Documentation",       "score": 4, "comment": "Comprehensive technical report and user guide submitted."}
    ]'::JSONB,
    4.55, 'Outstanding performance across all criteria. AgriSense is a top Demo Day contender.',
    NOW() - INTERVAL '2 days'
  );

  -- AquaWatch ET Month 1  [3,4,5,3,3] → 0.90+1.00+1.00+0.45+0.30 = 3.65
  INSERT INTO rubric_assessments (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, submitted_at)
  VALUES (
    v_rubric1_id, v_st2_id, v_mentor2_id, 'Month 1',
    '[
      {"criterion_name": "Technical Execution", "score": 3, "comment": "Sensor nodes assembled; LoRa range tests inconclusive beyond 800 m."},
      {"criterion_name": "Innovation",          "score": 4, "comment": "Solar-powered mesh is highly relevant for off-grid rural communities."},
      {"criterion_name": "Market Potential",    "score": 5, "comment": "Severe water crisis nationally; strong NGO and municipal buyer interest."},
      {"criterion_name": "Team Collaboration",  "score": 3, "comment": "Two members missed sprint reviews. Accountability mechanism needed."},
      {"criterion_name": "Documentation",       "score": 3, "comment": "Basic log maintained. Add circuit schematics and firmware version notes."}
    ]'::JSONB,
    3.65, 'Highly promising project. Fix LoRa range and enforce team accountability before Month 2.',
    NOW() - INTERVAL '21 days'
  );

  -- AquaWatch ET Month 2  [4,4,5,4,4] → 1.20+1.00+1.00+0.60+0.40 = 4.20
  INSERT INTO rubric_assessments (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, submitted_at)
  VALUES (
    v_rubric1_id, v_st2_id, v_mentor2_id, 'Month 2',
    '[
      {"criterion_name": "Technical Execution", "score": 4, "comment": "LoRa mesh stable at 2.1 km range. pH, turbidity, and DO sensors integrated."},
      {"criterion_name": "Innovation",          "score": 4, "comment": "Real-time SMS contamination alerts below configurable safety thresholds — novel for Ethiopia."},
      {"criterion_name": "Market Potential",    "score": 5, "comment": "MoU with Addis Ababa Water Authority in final stages of signing."},
      {"criterion_name": "Team Collaboration",  "score": 4, "comment": "Sprint attendance 100% this month. Clear ownership of subsystems."},
      {"criterion_name": "Documentation",       "score": 4, "comment": "Good technical documentation; REST API reference still incomplete."}
    ]'::JSONB,
    4.20, 'Impressive month-over-month improvement. Excellent Demo Day prospects. Finish API docs.',
    NOW() - INTERVAL '7 days'
  );

  -- ── Events ───────────────────────────────────────────────────────────────

  -- Event 1: Technical Writing Workshop (past — 20 days ago)
  INSERT INTO events (title, description, event_type, phase, date, location,
                      organizer_id, max_attendees, is_demo_day, rubric_id)
  VALUES (
    'Technical Writing & Progress Reporting Workshop',
    'Hands-on workshop covering how to write clear technical progress reports, documentation, and grant proposals. All prototyping teams must attend.',
    'training', 'prototyping',
    NOW() - INTERVAL '20 days',
    'AASTU Innovation Hub — Room 102',
    v_coordinator_id, 30, FALSE, NULL
  ) RETURNING id INTO v_evt_train;

  -- Event 2: Demo Day Pitch Workshop (upcoming — 7 days from now)
  INSERT INTO events (title, description, event_type, phase, date, location,
                      organizer_id, max_attendees, is_demo_day, rubric_id)
  VALUES (
    'Demo Day Pitch Preparation Workshop',
    'Intensive pitch training with industry mentors. Each team gets a 5-minute mock pitch and 10 minutes of structured feedback. Mandatory for Demo Day participants.',
    'workshop', 'prototyping',
    NOW() + INTERVAL '7 days',
    'AASTU Auditorium — Hall B',
    v_mentor_id, 20, FALSE, NULL
  ) RETURNING id INTO v_evt_workshop;

  -- Event 3: Innovation Cup 2026 Demo Day (future — 21 days from now)
  INSERT INTO events (title, description, event_type, phase, date, location,
                      organizer_id, max_attendees, is_demo_day, rubric_id)
  VALUES (
    'Innovation Cup 2026 — Demo Day',
    'Annual Demo Day where all prototyping startups present to a panel of judges. Top 3 teams advance to the incubation track. Each team: 5-min demo + 3-min Q&A.',
    'demo_day', 'prototyping',
    NOW() + INTERVAL '21 days',
    'AASTU Main Hall — Grand Auditorium',
    v_coordinator_id, 200, TRUE, v_rubric2_id
  ) RETURNING id INTO v_evt_demo;

  -- ── Event Registrations ──────────────────────────────────────────────────

  -- Training (past): all three active prototyping innovators attended
  INSERT INTO event_registrations (event_id, user_id) VALUES
    (v_evt_train, v_inv1_id),
    (v_evt_train, v_inv2_id),
    (v_evt_train, v_inv5_id)   -- Yonas just approved, joined to prepare
  ON CONFLICT DO NOTHING;

  -- Pitch Workshop (upcoming): inv1 and inv2 registered
  INSERT INTO event_registrations (event_id, user_id) VALUES
    (v_evt_workshop, v_inv1_id),
    (v_evt_workshop, v_inv2_id)
  ON CONFLICT DO NOTHING;

  -- Demo Day (future): both prototyping teams registered
  INSERT INTO event_registrations (event_id, user_id) VALUES
    (v_evt_demo, v_inv1_id),
    (v_evt_demo, v_inv2_id)
  ON CONFLICT DO NOTHING;

  -- ── Resource Requests ────────────────────────────────────────────────────

  -- AgriSense requests
  INSERT INTO resource_requests
    (startup_id, requested_by, resource_type, title, description, quantity,
     status, mentor_id, mentor_notes, reviewed_at, created_at)
  VALUES
    -- Approved: Lab access
    (v_st1_id, v_inv1_id, 'lab_access',
     'Electronics Lab 3B — Sensor Calibration Sessions',
     'Need access to Electronics Lab 3B for calibrating soil moisture and temperature sensors before field deployment. 3 sessions of 4 hours each.',
     '3 sessions (4 hrs each)',
     'approved', v_mentor_id,
     'Lab access granted for 2 weeks. Coordinate timing with lab technician Ato Girma Bekele (ext. 241).',
     NOW() - INTERVAL '25 days', NOW() - INTERVAL '28 days'),

    -- Approved: Materials
    (v_st1_id, v_inv1_id, 'materials',
     'Capacitive Soil Moisture Sensors v2.0 (×10)',
     '10 soil moisture sensors for field deployment at the AASTU experimental farm. Required for Month 3 pilot; current 4-sensor prototype is insufficient for 3-zone coverage.',
     '10 units',
     'approved', v_mentor_id,
     'Approved. Units available from department component stockroom. See coordinator for the release form (Form-IH-07).',
     NOW() - INTERVAL '15 days', NOW() - INTERVAL '18 days'),

    -- Pending: Equipment
    (v_st1_id, v_inv1_id, 'equipment',
     'Oscilloscope — Signal Analysis for LoRa Module',
     'Borrow a 4-channel oscilloscope to analyse analog sensor output and debug signal noise introduced in the LoRa transmission stage. Needed for 1 week.',
     '1 unit, 1 week',
     'pending', v_mentor_id, NULL, NULL, NOW() - INTERVAL '2 days');

  -- AquaWatch ET requests
  INSERT INTO resource_requests
    (startup_id, requested_by, resource_type, title, description, quantity,
     status, mentor_id, mentor_notes, reviewed_at, created_at)
  VALUES
    -- Approved: Lab access
    (v_st2_id, v_inv2_id, 'lab_access',
     'Water Quality Testing Lab — Sensor Validation',
     'Access to the Water Quality Lab in the Chemical Engineering block to validate pH, turbidity, and DO sensor readings against certified reference standards.',
     '4 sessions',
     'approved', v_mentor2_id,
     'Approved. Contact Dr. Sara Alemu in Chemical Engineering (Room 218). Lab is available Tuesdays and Thursdays 2–6 PM.',
     NOW() - INTERVAL '18 days', NOW() - INTERVAL '20 days'),

    -- Rejected: Equipment not available
    (v_st2_id, v_inv2_id, 'equipment',
     'University Drone — Aerial Deployment Site Survey',
     'Use the university DJI Phantom drone to survey LoRa sensor placement sites along the Akaki River for optimal coverage and minimal interference.',
     '1 drone, 1 day',
     'rejected', v_mentor2_id,
     'Request denied. The drone is fully allocated to Civil Engineering thesis projects this semester. Alternative: rent a commercial surveying service (~2 000 ETB) or conduct a GPS-based ground survey.',
     NOW() - INTERVAL '10 days', NOW() - INTERVAL '12 days'),

    -- Pending: Materials
    (v_st2_id, v_inv2_id, 'materials',
     'Water Chemistry Reagent Kits (×2)',
     'Standard reagent kits for field-calibrating water quality sensors — chlorine, phosphate, nitrate, and BOD detection standards. Needed for Akaki River field trial in Month 3.',
     '2 testing kits',
     'pending', v_mentor2_id, NULL, NULL, NOW() - INTERVAL '1 day');

  -- ── Phase 2 notifications ────────────────────────────────────────────────
  INSERT INTO notifications (user_id, type, title, message, link, is_read) VALUES
    (v_mentor_id,  'info',    'Prototyping Rubric Ready',
     'Coordinator has published the "Prototyping Progress Rubric". Use it to evaluate AgriSense monthly.',
     '/dashboard/mentor', false),
    (v_mentor_id,  'warning', 'Pending Resource Request',
     'AgriSense has a pending equipment request: "Oscilloscope — Signal Analysis for LoRa Module".',
     '/dashboard/mentor', false),
    (v_mentor2_id, 'warning', 'Pending Resource Request',
     'AquaWatch ET has a pending materials request: "Water Chemistry Reagent Kits".',
     '/dashboard/mentor', false),
    (v_inv1_id,    'success', 'Resource Request Approved',
     'Your request for Electronics Lab 3B access has been approved. Contact Ato Girma Bekele (ext. 241).',
     '/dashboard/innovator', true),
    (v_inv1_id,    'success', 'Resource Request Approved',
     'Your request for 10× soil moisture sensors has been approved. Collect the release form from the coordinator.',
     '/dashboard/innovator', true),
    (v_inv2_id,    'success', 'Resource Request Approved',
     'Your request for Water Quality Lab access has been approved. Contact Dr. Sara Alemu in Room 218.',
     '/dashboard/innovator', true),
    (v_inv2_id,    'error',   'Resource Request Rejected',
     'Your drone request was rejected (allocated to Civil Eng this semester). See mentor notes for alternatives.',
     '/dashboard/innovator', false),
    (v_coordinator_id, 'info', 'Demo Day Scheduled',
     'Innovation Cup 2026 Demo Day is set for ' ||
     TO_CHAR(NOW() + INTERVAL '21 days', 'DD Mon YYYY') ||
     '. AgriSense and AquaWatch ET are registered.',
     '/dashboard/coordinator', false),
    (v_coordinator_id, 'info', 'Rubric Assessments Available',
     'Mentor has submitted Month 3 evaluations for AgriSense (4.55) and Month 2 for AquaWatch ET (4.20).',
     '/dashboard/coordinator', false);

  RAISE NOTICE '✓ Phase 1 & 2 seed complete.';
  RAISE NOTICE '  Phase 1: open window (7 days ago → +30 days, cap 10)';
  RAISE NOTICE '    App1 (inv1) under_review   → mentor assigned (auto)';
  RAISE NOTICE '    App2 (inv2) submitted       → mentor1 assigned (auto, Electrical Eng)';
  RAISE NOTICE '    App3 (inv3) revision_req    → 1/2 resubmissions used, mentor assigned (coordinator override)';
  RAISE NOTICE '    App4 (inv4) rejected        → 2/2 resubmissions exhausted';
  RAISE NOTICE '    App5 (inv5) approved        → mentor assigned, ready for prototyping';
  RAISE NOTICE '  Phase 2: 2 rubrics, 5 assessments (3× AgriSense, 2× AquaWatch ET)';
  RAISE NOTICE '    3 events: past training, upcoming workshop (+7d), Demo Day (+21d)';
  RAISE NOTICE '    6 resource requests: 2 approved, 1 rejected, 3 pending';
  RAISE NOTICE '  Login passwords (all): Test@1234';

END $$;
