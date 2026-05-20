-- Evaluation cycles: group 4 quarterly evaluation periods into a single year-long
-- assessment unit. The coordinator sets a passing_mark (0–5 scale). A startup's
-- average weighted_score across the cycle's periods is compared to the mark to
-- determine competition eligibility.

CREATE TABLE IF NOT EXISTS evaluation_cycles (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  label        VARCHAR(100) NOT NULL,
  phase        VARCHAR(20)  NOT NULL DEFAULT 'prototyping'
               CHECK (phase IN ('prototyping', 'incubation')),
  passing_mark NUMERIC(4,2) NOT NULL DEFAULT 3.00
               CHECK (passing_mark >= 0 AND passing_mark <= 5),
  start_date   DATE         NOT NULL,
  created_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMP    DEFAULT NOW(),
  updated_at   TIMESTAMP    DEFAULT NOW()
);

-- Link each evaluation period to its parent cycle (nullable — existing periods stay unlinked)
ALTER TABLE evaluation_periods
  ADD COLUMN IF NOT EXISTS cycle_id UUID REFERENCES evaluation_cycles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_evaluation_periods_cycle_id ON evaluation_periods(cycle_id);
