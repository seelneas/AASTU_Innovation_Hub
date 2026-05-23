-- Migration 045: Competition-driven incubation duration and auto-graduation tracking
-- Adds:
--   competitions.incubation_duration_months  — how long all participants stay in incubation
--   startups.incubation_end_date            — when this startup's incubation period expires
--   startups.graduated_at                   — precise timestamp set on graduation
--   startups.source_competition_id          — which competition advanced this startup

ALTER TABLE competitions
  ADD COLUMN IF NOT EXISTS incubation_duration_months INT NOT NULL DEFAULT 6
    CHECK (incubation_duration_months BETWEEN 1 AND 120);

ALTER TABLE startups
  ADD COLUMN IF NOT EXISTS incubation_end_date  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS graduated_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source_competition_id UUID REFERENCES competitions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_startups_incubation_end
  ON startups (incubation_end_date)
  WHERE pipeline_stage = 4;

CREATE INDEX IF NOT EXISTS idx_startups_source_competition
  ON startups (source_competition_id);
