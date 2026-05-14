-- Migration 021: Award Letters
-- Stores the issued award letters (one per startup, issued by mentor after agreement is fully executed)

CREATE TABLE IF NOT EXISTS award_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID UNIQUE NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  issued_by UUID NOT NULL REFERENCES users(id),
  form_data JSONB NOT NULL DEFAULT '{}',
  pdf_file_path VARCHAR(500),
  status VARCHAR(20) DEFAULT 'issued' CHECK (status IN ('issued')),
  issued_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_award_letters_startup ON award_letters(startup_id);
CREATE INDEX IF NOT EXISTS idx_award_letters_issued_by ON award_letters(issued_by);
