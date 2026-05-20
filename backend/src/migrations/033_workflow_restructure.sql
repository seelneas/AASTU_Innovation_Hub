-- 033_workflow_restructure.sql
-- Restructure pipeline: drop unused tables, renumber graduation stage, add winner gating.
--
-- Changes:
--  1. Drop budget_requests (superseded by grant_requests)
--  2. Drop profit_reports (business stage removed)
--  3. Renumber pipeline_stage 7 (Graduated) → 5; remove ghost stages 5 & 6
--  4. Tighten pipeline_stage CHECK to 2–5
--  5. Remove 'proposal_review' and 'business' from pipeline_status CHECK

-- ─── 1. Drop obsolete tables ─────────────────────────────────────────────────
DROP TABLE IF EXISTS budget_requests CASCADE;
DROP TABLE IF EXISTS profit_reports CASCADE;

-- ─── 2. Fix any ghost stage 5/6 rows (defensive) ────────────────────────────
UPDATE startups
  SET pipeline_stage = 4, pipeline_status = 'incubating', updated_at = NOW()
WHERE pipeline_stage IN (5, 6);

-- ─── 3. Remove obsolete statuses ─────────────────────────────────────────────
UPDATE startups
  SET pipeline_status = 'incubating', updated_at = NOW()
WHERE pipeline_status IN ('proposal_review', 'business');

-- ─── 4. Renumber graduation: stage 7 → stage 5 ───────────────────────────────
UPDATE startups
  SET pipeline_stage = 5, updated_at = NOW()
WHERE pipeline_stage = 7;

-- ─── 5. Tighten CHECK on pipeline_stage ──────────────────────────────────────
ALTER TABLE startups DROP CONSTRAINT IF EXISTS startups_pipeline_stage_check;
ALTER TABLE startups ADD CONSTRAINT startups_pipeline_stage_check
  CHECK (pipeline_stage BETWEEN 2 AND 5);

-- ─── 6. Tighten CHECK on pipeline_status ─────────────────────────────────────
ALTER TABLE startups DROP CONSTRAINT IF EXISTS startups_pipeline_status_check;
ALTER TABLE startups ADD CONSTRAINT startups_pipeline_status_check
  CHECK (pipeline_status IN (
    'prototyping',
    'competition_ready',
    'competition_winner',
    'incubating',
    'graduated',
    'exited'
  ));

-- ─── 7. Ensure is_competition_winner backfill is accurate ────────────────────
-- Winners from competitions who are now at incubation/graduation
UPDATE startups s
  SET is_competition_winner = TRUE
WHERE is_competition_winner = FALSE
  AND EXISTS (
    SELECT 1 FROM competition_participants cp
    WHERE cp.startup_id = s.id AND cp.is_winner = TRUE
  );

-- ─── 8. Verification queries (informational) ─────────────────────────────────
-- SELECT pipeline_stage, pipeline_status, COUNT(*)
--   FROM startups GROUP BY 1, 2 ORDER BY 1, 2;
