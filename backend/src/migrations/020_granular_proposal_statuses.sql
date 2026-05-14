-- Migration 020: Granular proposal workflow statuses
-- Expands the status CHECK constraint so each action produces a distinct,
-- human-readable state that is consistent across innovator / advisor / mentor views.
--
-- New statuses:
--   submitted_to_advisor  – innovator submitted PDF to advisor for review
--   advisor_approved      – advisor signed the proposal (replaces advisor_signed)
--   sent_to_mentor        – innovator submitted signed doc to mentor (replaces submitted+submitted_to='mentor')
--   mentor_approved       – mentor approved the document (replaces approved)
--   rejected              – mentor issued a terminal rejection (separate from revision_requested)
--
-- Legacy statuses kept in constraint so existing rows remain valid:
--   submitted, advisor_signed, approved

ALTER TABLE incubation_documents
  DROP CONSTRAINT IF EXISTS incubation_documents_status_check;

ALTER TABLE incubation_documents
  ADD CONSTRAINT incubation_documents_status_check
  CHECK (status IN (
    'draft',
    'submitted',              -- legacy (pre-020 rows)
    'submitted_to_advisor',   -- innovator → advisor
    'revision_requested',     -- advisor or mentor sent back
    'advisor_signed',         -- legacy (pre-020 rows)
    'advisor_approved',       -- advisor signed; innovator must co-sign
    'sent_to_mentor',         -- both signed; awaiting mentor review
    'approved',               -- legacy (pre-020 rows)
    'mentor_approved',        -- mentor approved
    'rejected'                -- mentor terminal rejection
  ));
