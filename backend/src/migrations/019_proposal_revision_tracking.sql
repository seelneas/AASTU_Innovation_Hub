-- Migration 019: Track mentor revision cycles on the detailed proposal
-- Allows up to 15 mentor→innovator→advisor→mentor resubmission cycles.

ALTER TABLE incubation_documents
  ADD COLUMN IF NOT EXISTS mentor_revision_count INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mentor_revision_source VARCHAR(20) CHECK (mentor_revision_source IN ('advisor', 'mentor'));
-- mentor_revision_source: who most recently set status=revision_requested
-- 'advisor' = advisor sent back with comments
-- 'mentor'  = mentor rejected and sent back to both parties
