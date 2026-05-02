-- 004_innovation_applications.sql
-- Innovation Project Application Table

CREATE TABLE IF NOT EXISTS innovation_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Section 1: Applicant Details
    full_name VARCHAR(200) NOT NULL,
    university_name VARCHAR(200) NOT NULL,
    school_college VARCHAR(200) NOT NULL,
    department VARCHAR(200) NOT NULL,
    phone_number VARCHAR(30) NOT NULL,
    email_address VARCHAR(255) NOT NULL,
    submission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    year_of_study VARCHAR(20) NOT NULL CHECK (year_of_study IN ('1st', '2nd', '3rd', '4th', '5th/MSc/PhD')),
    project_title VARCHAR(500) NOT NULL,

    -- Section 2: Innovation Summary & Justification
    short_summary TEXT NOT NULL,
    background_justification TEXT NOT NULL,

    -- Section 3: Project Objectives
    general_objective TEXT NOT NULL,
    specific_objectives TEXT NOT NULL,

    -- Section 4: Application Area & Methodology
    application_area TEXT NOT NULL,
    methodology TEXT NOT NULL,
    expected_output TEXT NOT NULL,

    -- Section 5: Timeline & Resources
    timeline_workplan TEXT NOT NULL,
    gantt_chart_path VARCHAR(500) NULL,
    gantt_chart_original_name VARCHAR(255) NULL,
    budget_materials TEXT NOT NULL,
    budget_table_path VARCHAR(500) NULL,
    budget_table_original_name VARCHAR(255) NULL,

    -- Section 6: Confirmation
    confirmation_checked BOOLEAN NOT NULL DEFAULT FALSE,

    -- Metadata
    status VARCHAR(30) NOT NULL DEFAULT 'submitted' CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'revision_requested')),
    reviewer_notes TEXT NULL,
    reviewed_by UUID NULL REFERENCES users(id),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Innovation Applications
CREATE INDEX IF NOT EXISTS idx_innovation_app_user_id ON innovation_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_innovation_app_status ON innovation_applications(status);
CREATE INDEX IF NOT EXISTS idx_innovation_app_created ON innovation_applications(created_at DESC);
