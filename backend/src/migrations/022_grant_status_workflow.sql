-- Extend grant_requests status to support full evidence workflow.
-- New states: pending_uil, pending_vp, awaiting_evidence, evidence_pending, evidence_approved
-- Renames: forwarded_uil → pending_uil, forwarded_vp → pending_vp
-- Order: drop constraint → migrate data → add new constraint

-- Step 1: drop the old constraint so data can be updated freely
ALTER TABLE grant_requests DROP CONSTRAINT IF EXISTS grant_requests_status_check;

-- Step 2: migrate old status names
UPDATE grant_requests SET status = 'pending_uil' WHERE status = 'forwarded_uil';
UPDATE grant_requests SET status = 'pending_vp'  WHERE status = 'forwarded_vp';

-- Step 3: approved grants with verified evidence → evidence_approved
UPDATE grant_requests gr
SET status = 'evidence_approved'
WHERE gr.status = 'approved'
  AND EXISTS (
    SELECT 1 FROM grant_evidence ge
    WHERE ge.grant_request_id = gr.id AND ge.status = 'verified'
  );

-- Step 4: remaining approved grants → awaiting_evidence (innovator must submit proof)
UPDATE grant_requests
SET status = 'awaiting_evidence'
WHERE status = 'approved';

-- Step 5: add the new constraint with all required states
ALTER TABLE grant_requests
  ADD CONSTRAINT grant_requests_status_check CHECK (status IN (
    'pending', 'pending_uil', 'pending_vp',
    'approved', 'rejected',
    'awaiting_evidence', 'evidence_pending', 'evidence_approved'
  ));
