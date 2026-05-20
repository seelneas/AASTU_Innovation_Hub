-- 034_clean_seed_data.sql
-- Clean up seed data that references removed tables or old stage numbers.
-- Safe to run multiple times (idempotent).
--
-- Migration 033 already:
--   • Dropped profit_reports and budget_requests tables
--   • Migrated pipeline_stage 7 → 5
--   • Migrated stages 5/6 → 4
--   • Fixed pipeline_status 'proposal_review'/'business' → 'incubating'
--
-- This migration handles leftover seed-data concerns.

-- ─── 1. Fix the 008 seed startups that were at old stages ────────────────────
-- HabitatLab was seeded at stage 5 (proposal_review) → now stage 4 incubating
-- EthioPay was seeded at stage 6 (business) → now stage 4 incubating
-- EduBridge was seeded at stage 7 (graduated) → now stage 5 graduated
-- These are handled by 033; this is just a safety net.

UPDATE startups SET pipeline_stage = 4, pipeline_status = 'incubating', updated_at = NOW()
WHERE name IN ('HabitatLab', 'EthioPay')
  AND pipeline_stage NOT BETWEEN 2 AND 5;

UPDATE startups SET pipeline_stage = 5, pipeline_status = 'graduated', updated_at = NOW()
WHERE name = 'EduBridge'
  AND pipeline_stage != 5;

-- ─── 2. Confirm is_competition_winner set correctly on seed winners ──────────
UPDATE startups SET is_competition_winner = TRUE, updated_at = NOW()
WHERE name IN ('GreenPack Enset', 'CropGuard AI', 'HabitatLab', 'EthioPay', 'EduBridge')
  AND is_competition_winner = FALSE;

-- ─── 3. Remove profit_share_total from startups that shouldn't have it ────────
-- (The column stays — it's a simple numeric field on the startups table —
--  but we zero it out for non-graduated startups since profit_reports is gone.)
UPDATE startups SET profit_share_total = 0, updated_at = NOW()
WHERE pipeline_status != 'graduated' AND profit_share_total != 0;

-- ─── 4. Ensure historical graduated startups are at stage 5 ──────────────────
UPDATE startups SET pipeline_stage = 5, updated_at = NOW()
WHERE pipeline_status = 'graduated' AND pipeline_stage != 5;
