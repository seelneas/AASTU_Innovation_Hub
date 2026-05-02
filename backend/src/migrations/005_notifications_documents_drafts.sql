-- 005_notifications_documents_drafts.sql
-- Notifications, Documents, and Draft Support

-- ═══════════════════════════════════════════
-- Notifications table
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (type IN ('success', 'error', 'warning', 'info')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(500) NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);

-- ═══════════════════════════════════════════
-- Documents table
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id UUID NULL REFERENCES innovation_applications(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(20) NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_application_id ON documents(application_id);

-- ═══════════════════════════════════════════
-- Add draft support to innovation_applications
-- ═══════════════════════════════════════════
ALTER TABLE innovation_applications 
    ALTER COLUMN full_name DROP NOT NULL,
    ALTER COLUMN university_name DROP NOT NULL,
    ALTER COLUMN school_college DROP NOT NULL,
    ALTER COLUMN department DROP NOT NULL,
    ALTER COLUMN phone_number DROP NOT NULL,
    ALTER COLUMN email_address DROP NOT NULL,
    ALTER COLUMN year_of_study DROP NOT NULL,
    ALTER COLUMN project_title DROP NOT NULL,
    ALTER COLUMN short_summary DROP NOT NULL,
    ALTER COLUMN background_justification DROP NOT NULL,
    ALTER COLUMN general_objective DROP NOT NULL,
    ALTER COLUMN specific_objectives DROP NOT NULL,
    ALTER COLUMN application_area DROP NOT NULL,
    ALTER COLUMN methodology DROP NOT NULL,
    ALTER COLUMN expected_output DROP NOT NULL,
    ALTER COLUMN timeline_workplan DROP NOT NULL,
    ALTER COLUMN budget_materials DROP NOT NULL,
    ALTER COLUMN confirmation_checked SET DEFAULT FALSE;

-- Drop the year_of_study CHECK constraint for drafts (allow empty)
ALTER TABLE innovation_applications DROP CONSTRAINT IF EXISTS innovation_applications_year_of_study_check;
ALTER TABLE innovation_applications ADD CONSTRAINT innovation_applications_year_of_study_check 
    CHECK (year_of_study IS NULL OR year_of_study IN ('1st', '2nd', '3rd', '4th', '5th/MSc/PhD'));

-- Add last_completed_step column
ALTER TABLE innovation_applications ADD COLUMN IF NOT EXISTS last_completed_step INTEGER DEFAULT 1;
