-- Allow 'superseded' status on advisor_connections so coordinator assignments
-- can cleanly invalidate prior organic connections without marking them 'declined'.
ALTER TABLE advisor_connections
  DROP CONSTRAINT IF EXISTS advisor_connections_status_check;

ALTER TABLE advisor_connections
  ADD CONSTRAINT advisor_connections_status_check
  CHECK (status IN ('pending', 'accepted', 'declined', 'superseded'));
