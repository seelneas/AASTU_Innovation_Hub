-- Migration 049: Add journey_mentor_id to startups
-- Tracks the single mentor assigned by the coordinator to guide the startup
-- through the prototyping and incubation journey (post-approval).

ALTER TABLE startups
  ADD COLUMN IF NOT EXISTS journey_mentor_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_startups_journey_mentor ON startups(journey_mentor_id);
