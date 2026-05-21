-- 008_seed_coordinator_data.sql
-- Seed data for coordinator dashboard: startups at all pipeline stages,
-- competitions, budget requests, profit reports, and coordinator notifications.

DO $$
DECLARE
    v_coordinator_id UUID;
    v_mentor_id      UUID;
    v_advisor_id     UUID;
    v_uil_id         UUID;
    v_vp_id          UUID;

    -- innovator IDs
    v_inv1_id UUID;
    v_inv2_id UUID;
    v_inv3_id UUID;
    v_inv4_id UUID;
    v_inv5_id UUID;
    v_inv6_id UUID;

    -- application IDs
    v_app1_id UUID;
    v_app2_id UUID;
    v_app3_id UUID;
    v_app4_id UUID;
    v_app5_id UUID;
    v_app6_id UUID;

    -- startup IDs
    v_st1_id UUID;
    v_st2_id UUID;
    v_st3_id UUID;
    v_st4_id UUID;
    v_st5_id UUID;
    v_st6_id UUID;
    v_st7_id UUID;
    v_st8_id UUID;

    -- competition IDs
    v_comp1_id UUID;
    v_comp2_id UUID;
BEGIN

    -- ── Fetch seeded staff users ─────────────────────────────────────
    SELECT id INTO v_coordinator_id FROM users WHERE email = 'coordinator@aastu.edu.et';
    SELECT id INTO v_mentor_id      FROM users WHERE email = 'mentor@aastu.edu.et';
    SELECT id INTO v_advisor_id     FROM users WHERE email = 'advisor@aastu.edu.et';
    SELECT id INTO v_uil_id         FROM users WHERE email = 'uil@aastu.edu.et';
    SELECT id INTO v_vp_id          FROM users WHERE email = 'vp@aastu.edu.et';

    IF v_coordinator_id IS NULL THEN
        RAISE NOTICE 'coordinator@aastu.edu.et not found. Run seed_test_users.js first.';
        RETURN;
    END IF;

    -- ── Create additional innovator users (idempotent) ───────────────
    INSERT INTO users (email, password_hash, full_name, role, is_verified, is_active, department, college)
    VALUES
        ('innovator2@aastu.edu.et', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
         'Tigist Haile',    'STU', true, true, 'Electrical Engineering', 'Electrical & Computing'),
        ('innovator3@aastu.edu.et', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
         'Dawit Mekonen',   'STU', true, true, 'Civil Engineering',     'Civil & Environmental'),
        ('innovator4@aastu.edu.et', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
         'Hana Tesfaye',    'STU', true, true, 'Chemical Engineering',  'Chemical & Bio'),
        ('innovator5@aastu.edu.et', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
         'Yonas Girma',     'STU', true, true, 'Mechanical Engineering','Mechanical & Industrial'),
        ('innovator6@aastu.edu.et', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TqBOp.9A1F0Ty2mvFf0Kv3NxsZtK',
         'Selamawit Bekele','STU', true, true, 'Architecture',         'Architecture & Urban')
    ON CONFLICT (email) DO UPDATE SET
        full_name  = EXCLUDED.full_name,
        role       = 'STU',
        is_verified = true;

    SELECT id INTO v_inv1_id FROM users WHERE email = 'innovator@aastu.edu.et';
    SELECT id INTO v_inv2_id FROM users WHERE email = 'innovator2@aastu.edu.et';
    SELECT id INTO v_inv3_id FROM users WHERE email = 'innovator3@aastu.edu.et';
    SELECT id INTO v_inv4_id FROM users WHERE email = 'innovator4@aastu.edu.et';
    SELECT id INTO v_inv5_id FROM users WHERE email = 'innovator5@aastu.edu.et';
    SELECT id INTO v_inv6_id FROM users WHERE email = 'innovator6@aastu.edu.et';

    -- ── Clean up previous coordinator seed data ───────────────────────
    DELETE FROM profit_reports       WHERE startup_id IN (SELECT id FROM startups WHERE user_id IN (v_inv1_id,v_inv2_id,v_inv3_id,v_inv4_id,v_inv5_id,v_inv6_id));
    DELETE FROM budget_requests      WHERE startup_id IN (SELECT id FROM startups WHERE user_id IN (v_inv1_id,v_inv2_id,v_inv3_id,v_inv4_id,v_inv5_id,v_inv6_id));
    DELETE FROM competition_participants WHERE startup_id IN (SELECT id FROM startups WHERE user_id IN (v_inv1_id,v_inv2_id,v_inv3_id,v_inv4_id,v_inv5_id,v_inv6_id));
    DELETE FROM startups             WHERE user_id IN (v_inv1_id,v_inv2_id,v_inv3_id,v_inv4_id,v_inv5_id,v_inv6_id);
    DELETE FROM competitions         WHERE created_by = v_coordinator_id;
    DELETE FROM notifications        WHERE user_id = v_coordinator_id;
    -- Clean up seed applications for new innovators (idempotent)
    DELETE FROM innovation_applications WHERE user_id IN (v_inv2_id,v_inv3_id,v_inv4_id,v_inv5_id,v_inv6_id);

    -- ── Approved innovation applications (one per innovator) ─────────
    -- These represent applications that the mentor has already approved.
    -- The coordinator will advance them into the startups pipeline.

    -- App 2: Tigist – Smart Water Quality Monitor
    INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study,
        project_title, short_summary, background_justification,
        general_objective, specific_objectives, application_area,
        methodology, expected_output, timeline_workplan, budget_materials,
        confirmation_checked, status, last_completed_step,
        reviewed_by, reviewed_at, reviewer_notes
    ) VALUES (
        v_inv2_id, 'Tigist Haile', 'AASTU', 'Electrical & Computing', 'Electrical Engineering',
        '0922334455', 'innovator2@aastu.edu.et', CURRENT_DATE - INTERVAL '60 days', '3rd',
        'Smart Water Quality Monitor',
        'Real-time IoT system for monitoring water quality parameters in rural Ethiopia.',
        'Rural communities rely on unmonitored water sources, causing waterborne diseases.',
        'Develop a low-cost, solar-powered water quality sensor network.',
        '1. Design sensor nodes. 2. Build LoRa mesh. 3. Build web dashboard.',
        'Environmental Technology', 'Iterative hardware-software co-design.',
        'Deployed sensor network in 3 pilot sites.', '12 months.',
        'Sensors: 15000 ETB, LoRa modules: 8000 ETB, Solar: 12000 ETB',
        true, 'approved', 6, v_mentor_id, NOW() - INTERVAL '55 days', 'Strong technical approach, approve for prototype.'
    ) RETURNING id INTO v_app2_id;

    -- App 3: Dawit – Campus Navigation AR App
    INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study,
        project_title, short_summary, background_justification,
        general_objective, specific_objectives, application_area,
        methodology, expected_output, timeline_workplan, budget_materials,
        confirmation_checked, status, last_completed_step,
        reviewed_by, reviewed_at, reviewer_notes
    ) VALUES (
        v_inv3_id, 'Dawit Mekonen', 'AASTU', 'Civil & Environmental', 'Civil Engineering',
        '0933445566', 'innovator3@aastu.edu.et', CURRENT_DATE - INTERVAL '90 days', '4th',
        'Campus AR Navigation System',
        'Augmented reality mobile app for navigating AASTU campus buildings.',
        'New students struggle to navigate the large campus, wasting time.',
        'Build an AR navigation app with indoor positioning.',
        '1. Map campus. 2. Implement AR overlay. 3. Indoor positioning.',
        'Educational Technology', 'Agile sprints with weekly user testing.',
        'Mobile app for Android & iOS with 95% location accuracy.', '9 months.',
        'Dev tools: 5000 ETB, Testing devices: 8000 ETB',
        true, 'approved', 6, v_mentor_id, NOW() - INTERVAL '85 days', 'Innovative concept, good market fit.'
    ) RETURNING id INTO v_app3_id;

    -- App 4: Hana – Biodegradable Packaging from Enset
    INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study,
        project_title, short_summary, background_justification,
        general_objective, specific_objectives, application_area,
        methodology, expected_output, timeline_workplan, budget_materials,
        confirmation_checked, status, last_completed_step,
        reviewed_by, reviewed_at, reviewer_notes
    ) VALUES (
        v_inv4_id, 'Hana Tesfaye', 'AASTU', 'Chemical & Bio', 'Chemical Engineering',
        '0944556677', 'innovator4@aastu.edu.et', CURRENT_DATE - INTERVAL '120 days', '5th/MSc/PhD',
        'Enset-Based Biodegradable Packaging',
        'Manufacturing biodegradable packaging material from enset fiber waste.',
        'Plastic pollution is severe; Ethiopia produces vast enset agricultural waste.',
        'Develop scalable process for enset-fiber biodegradable packaging.',
        '1. Extract fiber. 2. Formulate composites. 3. Pilot production.',
        'Agri-Tech / Green Manufacturing', 'Experimental R&D with pilot scale-up.',
        'Biodegradable packaging samples meeting ISO standards.', '18 months.',
        'Lab materials: 45000 ETB, Equipment rental: 30000 ETB',
        true, 'approved', 6, v_mentor_id, NOW() - INTERVAL '115 days', 'High commercial potential, approved.'
    ) RETURNING id INTO v_app4_id;

    -- App 5: Yonas – AI Crop Disease Detector
    INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study,
        project_title, short_summary, background_justification,
        general_objective, specific_objectives, application_area,
        methodology, expected_output, timeline_workplan, budget_materials,
        confirmation_checked, status, last_completed_step,
        reviewed_by, reviewed_at, reviewer_notes
    ) VALUES (
        v_inv5_id, 'Yonas Girma', 'AASTU', 'Mechanical & Industrial', 'Mechanical Engineering',
        '0955667788', 'innovator5@aastu.edu.et', CURRENT_DATE - INTERVAL '180 days', '4th',
        'AI-Powered Crop Disease Detection',
        'Mobile app using computer vision to detect crop diseases from leaf photos.',
        'Smallholder farmers lose 30% of crops to preventable diseases due to late detection.',
        'Build CNN model for detecting 15 common Ethiopian crop diseases.',
        '1. Collect dataset. 2. Train CNN. 3. Deploy mobile app.',
        'Agriculture / AI', 'Transfer learning on ResNet-50 with local dataset.',
        'Mobile app with >92% accuracy on 15 disease classes.', '12 months.',
        'GPU cloud: 20000 ETB, Field research: 15000 ETB',
        true, 'approved', 6, v_mentor_id, NOW() - INTERVAL '170 days', 'Excellent technical execution plan.'
    ) RETURNING id INTO v_app5_id;

    -- App 6: Selamawit – Modular Low-Cost Housing Design Tool
    INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study,
        project_title, short_summary, background_justification,
        general_objective, specific_objectives, application_area,
        methodology, expected_output, timeline_workplan, budget_materials,
        confirmation_checked, status, last_completed_step,
        reviewed_by, reviewed_at, reviewer_notes
    ) VALUES (
        v_inv6_id, 'Selamawit Bekele', 'AASTU', 'Architecture & Urban', 'Architecture',
        '0966778899', 'innovator6@aastu.edu.et', CURRENT_DATE - INTERVAL '240 days', '5th/MSc/PhD',
        'Modular Low-Cost Housing Design Platform',
        'Web platform for designing affordable modular housing adapted to Ethiopian climate.',
        'Ethiopia faces acute housing deficit; existing tools are expensive and import-dependent.',
        'Create an open-source housing design platform optimized for local materials.',
        '1. Define design parameters. 2. Build 3D design engine. 3. Integrate cost estimator.',
        'Architecture / Construction Tech', 'User-centered design with architect pilot group.',
        'Web platform used by 50+ architects in pilot.', '24 months.',
        'Design tools: 10000 ETB, Server: 8000 ETB, User research: 12000 ETB',
        true, 'approved', 6, v_mentor_id, NOW() - INTERVAL '230 days', 'Strategic impact, approved for prototype.'
    ) RETURNING id INTO v_app6_id;

    -- Re-fetch app IDs since RETURNING only gives last row in some PG versions
    SELECT id INTO v_app1_id FROM innovation_applications WHERE user_id = v_inv1_id AND project_title = 'Smart Agriculture IoT System' LIMIT 1;
    SELECT id INTO v_app2_id FROM innovation_applications WHERE user_id = v_inv2_id LIMIT 1;
    SELECT id INTO v_app3_id FROM innovation_applications WHERE user_id = v_inv3_id LIMIT 1;
    SELECT id INTO v_app4_id FROM innovation_applications WHERE user_id = v_inv4_id LIMIT 1;
    SELECT id INTO v_app5_id FROM innovation_applications WHERE user_id = v_inv5_id LIMIT 1;
    SELECT id INTO v_app6_id FROM innovation_applications WHERE user_id = v_inv6_id LIMIT 1;

    -- ── Create Startups at each pipeline stage ────────────────────────

    -- ST1: Abebe – Stage 2 – Prototyping (Smart Agriculture IoT)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, notes, created_at, updated_at)
    VALUES (v_inv1_id, v_app1_id, 'AgriSense', 'Abebe Kebede', 'Software Engineering',
            'innovator@aastu.edu.et', 2, 'prototyping',
            'Prototype phase started. Lab access granted.',
            NOW() - INTERVAL '50 days', NOW() - INTERVAL '5 days')
    RETURNING id INTO v_st1_id;

    -- ST2: Tigist – Stage 2 – Prototyping (Smart Water Quality)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, notes, created_at, updated_at)
    VALUES (v_inv2_id, v_app2_id, 'AquaWatch ET', 'Tigist Haile', 'Electrical Engineering',
            'innovator2@aastu.edu.et', 2, 'prototyping',
            'Working on LoRa mesh prototype in hardware lab.',
            NOW() - INTERVAL '45 days', NOW() - INTERVAL '3 days')
    RETURNING id INTO v_st2_id;

    -- ST3: Dawit – Stage 3 – Competition Ready (Campus AR)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, notes, created_at, updated_at)
    VALUES (v_inv3_id, v_app3_id, 'NavAR Campus', 'Dawit Mekonen', 'Civil Engineering',
            'innovator3@aastu.edu.et', 3, 'competition_ready',
            'Prototype complete, registered for Innovation Cup 2026.',
            NOW() - INTERVAL '80 days', NOW() - INTERVAL '2 days')
    RETURNING id INTO v_st3_id;

    -- ST4: Hana – Stage 3 – Competition Winner (Biodegradable Packaging)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, is_competition_winner,
                          notes, created_at, updated_at)
    VALUES (v_inv4_id, v_app4_id, 'GreenPack Enset', 'Hana Tesfaye', 'Chemical Engineering',
            'innovator4@aastu.edu.et', 3, 'competition_winner', true,
            'Won 1st place at AASTU Innovation Summit 2025. Moving to proposal stage.',
            NOW() - INTERVAL '110 days', NOW() - INTERVAL '10 days')
    RETURNING id INTO v_st4_id;

    -- ST5: Yonas – Stage 4 – Incubating (AI Crop Disease)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, is_competition_winner,
                          budget_requested, notes, created_at, updated_at)
    VALUES (v_inv5_id, v_app5_id, 'CropGuard AI', 'Yonas Girma', 'Mechanical Engineering',
            'innovator5@aastu.edu.et', 4, 'incubating', true,
            85000.00,
            'In incubation. Preparing proposal for next stage.',
            NOW() - INTERVAL '160 days', NOW() - INTERVAL '7 days')
    RETURNING id INTO v_st5_id;

    -- ST6: Selamawit – Stage 5 – Proposal Review (Modular Housing)
    INSERT INTO startups (user_id, application_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, advisor_id, is_competition_winner,
                          budget_requested, budget_approved, notes, created_at, updated_at)
    VALUES (v_inv6_id, v_app6_id, 'HabitatLab', 'Selamawit Bekele', 'Architecture',
            'innovator6@aastu.edu.et', 5, 'proposal_review', v_advisor_id, true,
            120000.00, 120000.00,
            'Proposal & budget submitted. Advisor assigned. Awaiting VP approval.',
            NOW() - INTERVAL '220 days', NOW() - INTERVAL '14 days')
    RETURNING id INTO v_st6_id;

    -- ST7: Synthetic – Stage 6 – Business (EthioPay Fintech)
    -- Uses inv1 as a second startup to demonstrate multi-startup per user
    INSERT INTO startups (user_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, advisor_id, is_competition_winner,
                          budget_requested, budget_approved, profit_share_total,
                          notes, created_at, updated_at)
    VALUES (v_inv5_id, 'EthioPay', 'Yonas Girma', 'Mechanical Engineering',
            'innovator5@aastu.edu.et', 6, 'business', v_advisor_id, true,
            200000.00, 200000.00, 24750.00,
            'Live product. Quarterly revenue reporting active.',
            NOW() - INTERVAL '400 days', NOW() - INTERVAL '20 days')
    RETURNING id INTO v_st7_id;

    -- ST8: Synthetic – Stage 7 – Graduated (EduBridge)
    INSERT INTO startups (user_id, name, founder_name, department, email,
                          pipeline_stage, pipeline_status, is_competition_winner,
                          budget_approved, profit_share_total,
                          notes, created_at, updated_at)
    VALUES (v_inv6_id, 'EduBridge', 'Selamawit Bekele', 'Architecture',
            'innovator6@aastu.edu.et', 7, 'graduated', true,
            150000.00, 45000.00,
            'Successfully graduated. 10% profit share agreement fully honored.',
            NOW() - INTERVAL '700 days', NOW() - INTERVAL '60 days')
    RETURNING id INTO v_st8_id;

    -- ── Competitions ──────────────────────────────────────────────────

    -- Competition 1: Completed – AASTU Innovation Summit 2025
    INSERT INTO competitions (name, description, date, max_winners, status, created_by, winners_selected)
    VALUES ('AASTU Innovation Summit 2025',
            'Annual innovation showcase. Top 2 prototypes selected for incubation track.',
            '2025-11-20', 2, 'completed', v_coordinator_id, true)
    RETURNING id INTO v_comp1_id;

    -- Competition 2: Active – Innovation Cup 2026
    INSERT INTO competitions (name, description, date, max_winners, status, created_by, winners_selected)
    VALUES ('Innovation Cup 2026',
            'Semester showcase for Stage 2 prototypes. Top 3 teams advance to incubation.',
            CURRENT_DATE + INTERVAL '30 days', 3, 'active', v_coordinator_id, false)
    RETURNING id INTO v_comp2_id;

    -- Competition participants
    -- Summit 2025 (completed): Hana won
    INSERT INTO competition_participants (competition_id, startup_id, is_winner)
    VALUES
        (v_comp1_id, v_st4_id, true),   -- GreenPack Enset – winner
        (v_comp1_id, v_st5_id, false);  -- CropGuard AI – did not win this one

    -- Innovation Cup 2026 (active): AgriSense, AquaWatch ET, NavAR Campus entered
    INSERT INTO competition_participants (competition_id, startup_id, is_winner)
    VALUES
        (v_comp2_id, v_st1_id, false),  -- AgriSense
        (v_comp2_id, v_st2_id, false),  -- AquaWatch ET
        (v_comp2_id, v_st3_id, false);  -- NavAR Campus

    -- ── Budget Requests ───────────────────────────────────────────────

    -- CropGuard AI (Stage 4) – pending coordinator forwarding (≤100k → UIL)
    INSERT INTO budget_requests (startup_id, amount, category, description, status, requested_at)
    VALUES (v_st5_id, 85000.00, 'Equipment & Software',
            'GPU workstation for model training and edge inference hardware.',
            'pending', NOW() - INTERVAL '7 days');

    -- HabitatLab (Stage 5) – already forwarded to VP (>100k) and approved
    INSERT INTO budget_requests (startup_id, amount, category, description, status,
                                 coordinator_notes, coordinator_forwarded_at,
                                 approver_id, approved_at, approver_notes, requested_at)
    VALUES (v_st6_id, 120000.00, 'Lab & Fabrication',
            'CNC equipment rental and material costs for housing module fabrication.',
            'approved',
            'Amount exceeds 100k threshold. Forwarded to VP for approval.',
            NOW() - INTERVAL '60 days',
            v_vp_id, NOW() - INTERVAL '50 days',
            'Approved. Budget aligns with incubation milestone plan.',
            NOW() - INTERVAL '70 days');

    -- EthioPay (Stage 6) – forwarded to UIL, pending approval
    INSERT INTO budget_requests (startup_id, amount, category, description, status,
                                 coordinator_notes, coordinator_forwarded_at, requested_at)
    VALUES (v_st7_id, 75000.00, 'Marketing & Partnerships',
            'Market linkage program costs and trade fair participation fees.',
            'forwarded_uil',
            'Amount within UIL signing threshold. Forwarded for approval.',
            NOW() - INTERVAL '10 days',
            NOW() - INTERVAL '15 days');

    -- ── Profit Reports (Stage 6 – EthioPay) ─────────────────────────
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_by, submitted_at)
    VALUES
        (v_st7_id, 'Q1', 2026, 180000.00, 90000.00,  v_inv5_id, NOW() - INTERVAL '90 days'),
        (v_st7_id, 'Q2', 2026, 240000.00, 120000.00, v_inv5_id, NOW() - INTERVAL '60 days'),
        (v_st7_id, 'Q3', 2026, 270000.00, 135000.00, v_inv5_id, NOW() - INTERVAL '5 days');

    -- Graduated startup also has historical profit reports
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_by, submitted_at, verified_by, verified_at)
    VALUES
        (v_st8_id, 'Q1', 2025, 120000.00, 60000.00,  v_inv6_id, NOW() - INTERVAL '365 days', v_coordinator_id, NOW() - INTERVAL '360 days'),
        (v_st8_id, 'Q2', 2025, 150000.00, 80000.00,  v_inv6_id, NOW() - INTERVAL '275 days', v_coordinator_id, NOW() - INTERVAL '270 days'),
        (v_st8_id, 'Q3', 2025, 170000.00, 90000.00,  v_inv6_id, NOW() - INTERVAL '185 days', v_coordinator_id, NOW() - INTERVAL '180 days'),
        (v_st8_id, 'Q4', 2025, 200000.00, 120000.00, v_inv6_id, NOW() - INTERVAL '95 days',  v_coordinator_id, NOW() - INTERVAL '90 days');

    -- Update EthioPay total profit_share_total to match reports (9000+12000+13500 = 34500)
    UPDATE startups SET profit_share_total = 34500.00 WHERE id = v_st7_id;

    -- ── Coordinator Notifications ─────────────────────────────────────
    INSERT INTO notifications (user_id, type, title, message, link, is_read)
    VALUES
        (v_coordinator_id, 'info',    'New Budget Request',
         'CropGuard AI has submitted a budget request of 85,000 ETB awaiting your review.',
         '/dashboard/coordinator', false),

        (v_coordinator_id, 'success', 'HabitatLab Budget Approved',
         'VP has approved the 120,000 ETB budget for HabitatLab. Move to incubation.',
         '/dashboard/coordinator', true),

        (v_coordinator_id, 'info',    'Innovation Cup 2026 Registrations Open',
         '3 startups have registered for Innovation Cup 2026. Review participants.',
         '/dashboard/coordinator', false),

        (v_coordinator_id, 'success', 'EduBridge Graduated',
         'EduBridge has successfully completed the incubation program. Total profit share: 45,000 ETB.',
         '/dashboard/coordinator', true),

        (v_coordinator_id, 'warning', 'Profit Report Due',
         'EthioPay Q3 2026 profit report has been submitted. Verify and confirm.',
         '/dashboard/coordinator', false);

    RAISE NOTICE 'Coordinator seed data inserted successfully.';
END $$;
