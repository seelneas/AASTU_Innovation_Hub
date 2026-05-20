-- Migration 030: Criteria snapshot per evaluation period
-- Each period freezes a copy of the rubric criteria at creation time.
-- Coordinator can adjust the snapshot before the period starts (is_locked = false).
-- Once start_date is reached the snapshot is locked and all assessments score against it.

ALTER TABLE evaluation_periods
  ADD COLUMN IF NOT EXISTS quarter        SMALLINT CHECK (quarter BETWEEN 1 AND 4),
  ADD COLUMN IF NOT EXISTS criteria_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS is_locked      BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN evaluation_periods.quarter IS '1–4 within the annual evaluation cycle';
COMMENT ON COLUMN evaluation_periods.criteria_snapshot IS 'Frozen copy of rubric criteria at period creation; adjustable until start_date, then locked';
COMMENT ON COLUMN evaluation_periods.is_locked IS 'True once start_date is reached; blocks further edits to criteria_snapshot';
