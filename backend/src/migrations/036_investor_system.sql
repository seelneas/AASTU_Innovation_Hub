-- Migration 036: Investor System
-- Adds investor role, application workflow, company profiles, and interest tracking

-- 1. Extend role CHECK constraint to include INV
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('STU', 'MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES', 'INV'));

-- 2. Add seeking_investment flag to startups (coordinator-toggled)
ALTER TABLE startups ADD COLUMN IF NOT EXISTS seeking_investment BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_startups_seeking_investment
  ON startups(seeking_investment)
  WHERE seeking_investment = TRUE;

-- 3. investor_applications: pre-account public submissions
CREATE TABLE IF NOT EXISTS investor_applications (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name                VARCHAR(300) NOT NULL,
  company_type                VARCHAR(50)  NOT NULL
    CHECK (company_type IN ('LLC', 'PLC', 'NGO', 'Government', 'International', 'Other')),
  investment_focus            TEXT[]       NOT NULL DEFAULT '{}',
  description                 TEXT,
  rep_full_name               VARCHAR(200) NOT NULL,
  rep_title                   VARCHAR(150),
  rep_email                   VARCHAR(255) NOT NULL,
  rep_phone                   VARCHAR(50),
  country                     VARCHAR(100),
  city                        VARCHAR(100),
  address                     TEXT,
  website_url                 VARCHAR(500),
  -- Document file paths (relative to uploads/investor-docs/)
  business_registration_path  TEXT,
  tin_certificate_path        TEXT,
  letter_of_intent_path       TEXT,
  company_profile_path        TEXT,
  representative_id_path      TEXT,
  -- Review lifecycle
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  reviewed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewer_notes  TEXT,
  reviewed_at     TIMESTAMP,
  created_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_investor_applications_status
  ON investor_applications(status);
CREATE INDEX IF NOT EXISTS idx_investor_applications_rep_email
  ON investor_applications(rep_email);

-- 4. investor_companies: profile for verified INV users
CREATE TABLE IF NOT EXISTS investor_companies (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_name     VARCHAR(300) NOT NULL,
  company_type     VARCHAR(50)  NOT NULL,
  investment_focus TEXT[]       NOT NULL DEFAULT '{}',
  description      TEXT,
  country          VARCHAR(100),
  city             VARCHAR(100),
  website_url      VARCHAR(500),
  logo_path        TEXT,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_investor_companies_user_id
  ON investor_companies(user_id);

-- 5. investor_interests: investor expresses interest in a startup
CREATE TABLE IF NOT EXISTS investor_interests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investor_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  startup_id       UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  interest_type    VARCHAR(30) NOT NULL
    CHECK (interest_type IN ('equity', 'grant', 'partnership', 'mentorship')),
  message          TEXT,
  investment_range VARCHAR(100),
  status           VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'introduced', 'meeting_scheduled', 'partnership_formed', 'declined')),
  uil_notes        TEXT,
  introduced_by    UUID REFERENCES users(id) ON DELETE SET NULL,
  introduced_at    TIMESTAMP,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW(),
  UNIQUE (investor_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_investor_interests_investor
  ON investor_interests(investor_id);
CREATE INDEX IF NOT EXISTS idx_investor_interests_startup
  ON investor_interests(startup_id);
CREATE INDEX IF NOT EXISTS idx_investor_interests_status
  ON investor_interests(status);
