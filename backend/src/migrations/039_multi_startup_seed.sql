-- 039_multi_startup_seed.sql
-- Adds a second approved application and startup for innovator@aastu.edu.et (Abebe Kebede)
-- so the "My Startup" section shows the multi-startup selector in action.
-- Idempotent — safe to re-run.

DO $$
DECLARE
  v_inv1_id    UUID;
  v_mentor_id  UUID;
  v_app2_id    UUID;
  v_st2_id     UUID;
  v_comp_id    UUID;
BEGIN
  SELECT id INTO v_inv1_id   FROM users WHERE email = 'innovator@aastu.edu.et';
  SELECT id INTO v_mentor_id FROM users WHERE email = 'mentor@aastu.edu.et';

  IF v_inv1_id IS NULL THEN
    RAISE NOTICE '039: innovator@aastu.edu.et not found — skipping.';
    RETURN;
  END IF;

  -- ── Idempotent cleanup ──────────────────────────────────────────────────────
  DELETE FROM competition_participants
  WHERE  startup_id IN (
    SELECT id FROM startups WHERE user_id = v_inv1_id AND name = 'EthioLearn'
  );

  DELETE FROM startups
  WHERE  user_id = v_inv1_id AND name = 'EthioLearn';

  DELETE FROM mentor_assignments
  WHERE  application_id IN (
    SELECT id FROM innovation_applications
    WHERE  user_id = v_inv1_id AND project_title = 'EthioLearn – AI Adaptive Learning Platform'
  );

  DELETE FROM innovation_applications
  WHERE  user_id = v_inv1_id
    AND  project_title = 'EthioLearn – AI Adaptive Learning Platform';

  -- ── Second approved application (previous window) ──────────────────────────
  INSERT INTO innovation_applications (
    user_id, full_name, university_name, school_college, department,
    phone_number, email_address, submission_date, year_of_study,
    project_title, short_summary, background_justification,
    general_objective, specific_objectives, application_area,
    methodology, expected_output, timeline_workplan, budget_materials,
    confirmation_checked, status, last_completed_step,
    reviewed_by, reviewed_at, reviewer_notes, assigned_mentor_id
  ) VALUES (
    v_inv1_id,
    'Abebe Kebede',
    'AASTU',
    'Electrical & Computing',
    'Software Engineering',
    '0911223344',
    'innovator@aastu.edu.et',
    CURRENT_DATE - INTERVAL '150 days',
    '4th',
    'EthioLearn – AI Adaptive Learning Platform',
    'A web platform that uses NLP to personalise lesson delivery for Ethiopian university students based on individual learning pace and past performance.',
    'Conventional lecture-based teaching fails the 40 % of students whose learning speed deviates significantly from the class average, leading to high dropout rates.',
    'Build an adaptive learning platform that customises content sequencing and difficulty for each student in real time.',
    '1. Collect AASTU curriculum data  2. Train NLP recommendation model  3. Build learner-profile engine  4. Run 200-student pilot',
    'Educational Technology',
    'Iterative development with monthly feedback loops from a 30-student pilot cohort at AASTU.',
    'Web platform serving 200 students with personalised lesson paths, spaced-repetition quizzes, and progress analytics.',
    'Months 1–4: data & model training; Months 5–9: platform build; Months 10–12: pilot & refinement.',
    'GPU compute: 18 000 ETB  Design tools: 5 000 ETB  User research: 8 000 ETB',
    TRUE,
    'approved',
    6,
    v_mentor_id,
    NOW() - INTERVAL '140 days',
    'Strong educational impact potential. Solid NLP methodology and dataset plan. Approved for prototyping.',
    v_mentor_id
  ) RETURNING id INTO v_app2_id;

  -- Mentor assignment record
  IF v_mentor_id IS NOT NULL THEN
    INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
    VALUES (v_app2_id, v_mentor_id, NULL, TRUE)
    ON CONFLICT (application_id) DO UPDATE SET mentor_id = v_mentor_id;
  END IF;

  -- ── Startup at Stage 3 — competition_ready ──────────────────────────────────
  INSERT INTO startups (
    user_id, application_id, name, founder_name, department, email,
    pipeline_stage, pipeline_status,
    notes, created_at, updated_at
  ) VALUES (
    v_inv1_id,
    v_app2_id,
    'EthioLearn',
    'Abebe Kebede',
    'Software Engineering',
    'innovator@aastu.edu.et',
    3,
    'competition_ready',
    'Prototype complete. Personalisation engine achieves 87 % accuracy on pilot cohort. Registered for Innovation Cup 2026.',
    NOW() - INTERVAL '120 days',
    NOW() - INTERVAL '10 days'
  ) RETURNING id INTO v_st2_id;

  -- ── Register in Innovation Cup 2026 if it exists ────────────────────────────
  SELECT id INTO v_comp_id
  FROM   competitions
  WHERE  name = 'Innovation Cup 2026'
  LIMIT  1;

  IF v_comp_id IS NOT NULL THEN
    INSERT INTO competition_participants (competition_id, startup_id, is_winner)
    VALUES (v_comp_id, v_st2_id, FALSE)
    ON CONFLICT DO NOTHING;
  END IF;

  -- ── Notification for the innovator ─────────────────────────────────────────
  INSERT INTO notifications (user_id, type, title, message, link, is_read)
  VALUES (
    v_inv1_id,
    'success',
    'EthioLearn Ready for Competition',
    'Your EthioLearn prototype is complete and has been registered for Innovation Cup 2026. Visit "My Startup" to review your progress.',
    '/dashboard/innovator?tab=startup',
    FALSE
  );

  RAISE NOTICE '039: Second startup "EthioLearn" (id=%) created for innovator@aastu.edu.et', v_st2_id;
END $$;
