-- Phase 3: Incubation Stage
-- advisor invites, profiles, connections, incubation documents, grant management

-- Advisor invite tokens (coordinator generates)
CREATE TABLE IF NOT EXISTS advisor_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token VARCHAR(128) UNIQUE NOT NULL,
  email VARCHAR(255),
  created_by UUID NOT NULL REFERENCES users(id),
  used_by UUID REFERENCES users(id),
  used_at TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Advisor profiles
CREATE TABLE IF NOT EXISTS advisor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT,
  expertise_areas TEXT[] DEFAULT '{}',
  linkedin_url VARCHAR(500),
  institution VARCHAR(255),
  years_experience INT DEFAULT 0,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Advisor-startup connections (innovator initiates, advisor accepts/declines)
CREATE TABLE IF NOT EXISTS advisor_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  advisor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  message TEXT,
  responded_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(startup_id, advisor_id)
);

-- Incubation documents (3 per startup: detailed_proposal, agreement_letter, budget_list)
CREATE TABLE IF NOT EXISTS incubation_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  doc_type VARCHAR(30) NOT NULL CHECK (doc_type IN ('detailed_proposal', 'agreement_letter', 'budget_list')),
  status VARCHAR(30) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'revision_requested', 'approved')),
  form_data JSONB NOT NULL DEFAULT '{}',
  mentor_comments TEXT,
  advisor_signed BOOLEAN DEFAULT FALSE,
  innovator_signed BOOLEAN DEFAULT FALSE,
  advisor_signature_data TEXT,
  innovator_signature_data TEXT,
  mentor_id UUID REFERENCES users(id),
  submitted_at TIMESTAMP,
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(startup_id, doc_type)
);

-- Document revision history
CREATE TABLE IF NOT EXISTS document_revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES incubation_documents(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES users(id),
  previous_data JSONB,
  comment TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Grant requests (500k ETB total per startup)
CREATE TABLE IF NOT EXISTS grant_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES users(id),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  purpose TEXT NOT NULL,
  budget_breakdown JSONB,
  status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'forwarded_uil', 'forwarded_vp', 'approved', 'rejected')),
  approver_id UUID REFERENCES users(id),
  approver_notes TEXT,
  approved_at TIMESTAMP,
  coordinator_forwarded_at TIMESTAMP,
  released_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Grant evidence (must submit before next grant request is allowed)
CREATE TABLE IF NOT EXISTS grant_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_request_id UUID NOT NULL REFERENCES grant_requests(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id),
  description TEXT NOT NULL,
  evidence_type VARCHAR(30) CHECK (evidence_type IN ('receipt', 'bank_statement', 'photo', 'report', 'other')),
  file_path VARCHAR(500),
  form_data JSONB DEFAULT '{}',
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMP,
  submitted_at TIMESTAMP DEFAULT NOW()
);

-- Add grant tracking columns to startups
ALTER TABLE startups
  ADD COLUMN IF NOT EXISTS grant_total NUMERIC(15,2) DEFAULT 500000,
  ADD COLUMN IF NOT EXISTS grant_used NUMERIC(15,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS advisor_connection_id UUID REFERENCES advisor_connections(id);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_advisor_connections_startup ON advisor_connections(startup_id);
CREATE INDEX IF NOT EXISTS idx_advisor_connections_advisor ON advisor_connections(advisor_id);
CREATE INDEX IF NOT EXISTS idx_incubation_documents_startup ON incubation_documents(startup_id);
CREATE INDEX IF NOT EXISTS idx_grant_requests_startup ON grant_requests(startup_id);
CREATE INDEX IF NOT EXISTS idx_grant_evidence_request ON grant_evidence(grant_request_id);
