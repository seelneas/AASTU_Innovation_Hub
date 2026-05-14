-- Allow mentors to request revision on resource requests so innovators can revise and resubmit.
-- Adds 'needs_revision' to the status enum and tracks the iteration count.

ALTER TABLE resource_requests
  DROP CONSTRAINT IF EXISTS resource_requests_status_check;

ALTER TABLE resource_requests
  ADD CONSTRAINT resource_requests_status_check
    CHECK (status IN ('pending', 'approved', 'rejected', 'needs_revision'));

ALTER TABLE resource_requests
  ADD COLUMN IF NOT EXISTS revision_count INTEGER NOT NULL DEFAULT 0;
