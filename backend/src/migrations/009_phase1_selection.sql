-- Phase 1: Application Selection Stage
-- Adds application windows, mentor assignments, and resubmission tracking

-- Application window: coordinator controls when submissions are open and how many
CREATE TABLE IF NOT EXISTS application_windows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  open_date TIMESTAMP NOT NULL,
  close_date TIMESTAMP,
  max_projects INT,  -- NULL means no cap
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Only one window can be active at a time (enforced in application logic)
CREATE INDEX IF NOT EXISTS idx_application_windows_active ON application_windows(is_active);

-- Mentor assignments: tracks which mentor is assigned to each application
CREATE TABLE IF NOT EXISTS mentor_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES innovation_applications(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP DEFAULT NOW(),
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,  -- NULL = auto-assigned by system
  is_active BOOLEAN DEFAULT TRUE,
  UNIQUE(application_id)  -- one active mentor per application
);

CREATE INDEX IF NOT EXISTS idx_mentor_assignments_mentor_id ON mentor_assignments(mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_assignments_application_id ON mentor_assignments(application_id);

-- Track how many times an application has been resubmitted (max 2)
ALTER TABLE innovation_applications
  ADD COLUMN IF NOT EXISTS resubmission_count INT DEFAULT 0;

-- Track which mentor is assigned (denormalized for fast lookup on application queries)
ALTER TABLE innovation_applications
  ADD COLUMN IF NOT EXISTS assigned_mentor_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_innovation_applications_assigned_mentor
  ON innovation_applications(assigned_mentor_id);
