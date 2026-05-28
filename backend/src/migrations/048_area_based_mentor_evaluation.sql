-- Migration 048: Area-based mentor assignment + application evaluation system
-- Mentors are now assigned by application_area (treated as department).
-- Single area → 3 mentors; multiple areas → 1 mentor per area.
-- Mentors score applications with fixed criteria; aggregate auto-approves/rejects.

-- 1. Add passing_mark (0–100) to application_windows
ALTER TABLE application_windows
  ADD COLUMN IF NOT EXISTS passing_mark NUMERIC(5,2) NOT NULL DEFAULT 50.00
    CHECK (passing_mark >= 0 AND passing_mark <= 100);

-- 2. Replace UNIQUE(application_id) with UNIQUE(application_id, mentor_id)
--    so multiple mentors can be assigned to one application
ALTER TABLE mentor_assignments
  DROP CONSTRAINT IF EXISTS mentor_assignments_application_id_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'mentor_assignments_application_mentor_key'
  ) THEN
    ALTER TABLE mentor_assignments
      ADD CONSTRAINT mentor_assignments_application_mentor_key UNIQUE (application_id, mentor_id);
  END IF;
END$$;

-- 3. Track which application area each mentor was assigned for
ALTER TABLE mentor_assignments
  ADD COLUMN IF NOT EXISTS application_area VARCHAR(200);

-- 4. Application evaluations: fixed-criteria scoring by mentors (pre-approval stage)
CREATE TABLE IF NOT EXISTS application_evaluations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES innovation_applications(id) ON DELETE CASCADE,
  mentor_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scores         JSONB NOT NULL,
  total_score    NUMERIC(5,2) NOT NULL CHECK (total_score >= 0 AND total_score <= 100),
  general_comment TEXT,
  submitted_at   TIMESTAMP DEFAULT NOW(),
  UNIQUE (application_id, mentor_id)
);

CREATE INDEX IF NOT EXISTS idx_app_evals_application_id ON application_evaluations(application_id);
CREATE INDEX IF NOT EXISTS idx_app_evals_mentor_id      ON application_evaluations(mentor_id);
