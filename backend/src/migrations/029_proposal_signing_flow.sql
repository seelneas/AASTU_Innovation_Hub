-- 029_proposal_signing_flow.sql
-- Preserve the originally-signed proposal PDF so that when an advisor
-- requests revisions the innovator's initial sign-off record is never lost.

ALTER TABLE incubation_documents
  ADD COLUMN IF NOT EXISTS original_signed_pdf_file_path VARCHAR(500);
