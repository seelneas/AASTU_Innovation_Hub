-- Add applicant_type column to innovation_applications so draft state persists across sessions
ALTER TABLE innovation_applications
  ADD COLUMN IF NOT EXISTS applicant_type VARCHAR(10) CHECK (applicant_type IN ('student', 'staff'));
