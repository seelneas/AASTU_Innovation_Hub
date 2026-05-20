-- Add file upload support and richer fields to grant evidence submissions
ALTER TABLE grant_evidence
  ADD COLUMN IF NOT EXISTS file_paths    JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS original_names JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS spent_at      DATE,
  ADD COLUMN IF NOT EXISTS expense_items JSONB DEFAULT '[]';
