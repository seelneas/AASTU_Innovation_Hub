-- Add VP and UIL signature columns to incubation_documents for agreement letter multi-party signing
ALTER TABLE incubation_documents
  ADD COLUMN IF NOT EXISTS vp_signed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS uil_signed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS vp_signature_data TEXT,
  ADD COLUMN IF NOT EXISTS uil_signature_data TEXT;
