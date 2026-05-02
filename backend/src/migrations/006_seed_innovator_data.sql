-- 006_seed_innovator_data.sql
-- Seed data for innovator@aastu.edu.et

-- First, update the existing user to ensure they have the right details
UPDATE users SET 
    full_name = 'Abebe Kebede', 
    department = 'Software Engineering',
    role = 'STU',
    is_verified = true
WHERE email = 'innovator@aastu.edu.et';

-- Get the user id
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM users WHERE email = 'innovator@aastu.edu.et';

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'User innovator@aastu.edu.et not found. Please create the user first or register.';
        RETURN;
    END IF;

    -- Clean up old seed data if any (to allow re-running)
    DELETE FROM notifications WHERE user_id = v_user_id;
    DELETE FROM documents WHERE user_id = v_user_id;
    DELETE FROM innovation_applications WHERE user_id = v_user_id;

    -- 1. Applications
    -- Submitted Application
    INSERT INTO innovation_applications (
        user_id, project_title, full_name, university_name, school_college, department, 
        phone_number, email_address, submission_date, year_of_study, short_summary, 
        background_justification, general_objective, specific_objectives, application_area, 
        methodology, expected_output, timeline_workplan, budget_materials, status, 
        confirmation_checked, last_completed_step
    ) VALUES (
        v_user_id, 
        'Smart Agriculture IoT System', 
        'Abebe Kebede', 
        'AASTU', 
        'Electrical & Computing', 
        'Software Engineering', 
        '0911223344', 
        'innovator@aastu.edu.et', 
        CURRENT_DATE - INTERVAL '5 days', 
        '4th', 
        'An IoT-based system to monitor soil moisture and automate irrigation.', 
        'Traditional farming lacks precise irrigation, leading to water waste.', 
        'To develop a low-cost IoT system for smart farming.', 
        '1. Design sensors. 2. Build gateway. 3. Develop mobile app.', 
        'Agriculture', 
        'Agile methodology with hardware prototyping.', 
        'Working prototype and mobile dashboard.', 
        '6 months timeline.', 
        'Sensors: 2000 ETB, Microcontrollers: 3000 ETB', 
        'under_review', 
        true, 
        6
    );

    -- Draft Application
    INSERT INTO innovation_applications (
        user_id, project_title, full_name, university_name, school_college, department, 
        phone_number, email_address, submission_date, year_of_study, short_summary, 
        status, confirmation_checked, last_completed_step
    ) VALUES (
        v_user_id, 
        'AI Powered Health Assistant', 
        'Abebe Kebede', 
        'AASTU', 
        'Electrical & Computing', 
        'Software Engineering', 
        '0911223344', 
        'innovator@aastu.edu.et', 
        CURRENT_DATE, 
        '4th', 
        'A chatbot to help students with mental health.', 
        'draft', 
        false, 
        2
    );

    -- 2. Notifications
    INSERT INTO notifications (user_id, type, title, message, link, is_read)
    VALUES 
    (v_user_id, 'success', 'Welcome to Innovation Hub', 'Your account has been successfully set up.', '/dashboard/innovator', true),
    (v_user_id, 'info', 'Application Received', 'Your application "Smart Agriculture IoT System" has been received.', '/dashboard/innovator', false),
    (v_user_id, 'warning', 'Incomplete Application', 'You have a draft application "AI Powered Health Assistant" waiting for completion.', '/dashboard/innovator/apply', false);

    -- 3. Documents
    INSERT INTO documents (user_id, name, original_name, file_path, file_type, file_size, status)
    VALUES 
    (v_user_id, 'Project Proposal v1', 'proposal_v1.pdf', 'uploads/documents/dummy_proposal.pdf', 'PDF', 1048576, 'approved'),
    (v_user_id, 'Technical Specs', 'specs.docx', 'uploads/documents/dummy_specs.docx', 'DOCX', 524288, 'pending'),
    (v_user_id, 'Budget Breakdown', 'budget.xlsx', 'uploads/documents/dummy_budget.xlsx', 'XLSX', 262144, 'pending');

END $$;
