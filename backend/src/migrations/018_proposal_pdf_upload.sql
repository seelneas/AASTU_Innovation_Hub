-- Migration 018: PDF-based Detailed Proposal
-- Adds PDF upload support, advisor section comments, and routing column to incubation_documents.

-- 1. Add PDF upload columns
ALTER TABLE incubation_documents
  ADD COLUMN IF NOT EXISTS pdf_file_path      VARCHAR(500),
  ADD COLUMN IF NOT EXISTS pdf_original_name  VARCHAR(255),
  ADD COLUMN IF NOT EXISTS pdf_version        INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS advisor_pdf_comments JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS submitted_to       VARCHAR(20) CHECK (submitted_to IN ('advisor', 'mentor'));

-- 2. Extend the status constraint to include advisor_signed state
ALTER TABLE incubation_documents
  DROP CONSTRAINT IF EXISTS incubation_documents_status_check;

ALTER TABLE incubation_documents
  ADD CONSTRAINT incubation_documents_status_check
  CHECK (status IN ('draft', 'submitted', 'revision_requested', 'advisor_signed', 'approved'));

-- 3. Ensure uploads/proposals directory exists (handled at app startup, not SQL level)
--    Template PDF is served from: backend/public/templates/proposal_template.pdf
