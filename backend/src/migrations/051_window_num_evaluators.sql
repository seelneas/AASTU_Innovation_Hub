-- Migration 051: Add num_evaluators to application_windows
-- Coordinators set how many mentors are assigned per application when the
-- project has a single application area. For multiple areas, the system
-- always assigns exactly 1 least-loaded mentor per area regardless.

ALTER TABLE application_windows
  ADD COLUMN IF NOT EXISTS num_evaluators INT NOT NULL DEFAULT 3
    CHECK (num_evaluators >= 1 AND num_evaluators <= 10);
