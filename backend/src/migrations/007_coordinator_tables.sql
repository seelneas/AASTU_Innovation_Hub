-- 007_coordinator_tables.sql
-- Coordinator pipeline tables: startups, competitions, budget_requests, profit_reports

-- ═══════════════════════════════════════════
-- Startups (Stage 2–7 pipeline tracking)
-- Created by coordinator when advancing an approved application
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS startups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES innovation_applications(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    advisor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(500) NOT NULL,
    founder_name VARCHAR(200) NOT NULL,
    department VARCHAR(200),
    email VARCHAR(255),
    pipeline_stage INTEGER NOT NULL DEFAULT 2 CHECK (pipeline_stage BETWEEN 2 AND 7),
    pipeline_status VARCHAR(30) NOT NULL DEFAULT 'prototyping'
        CHECK (pipeline_status IN ('prototyping', 'competition_ready', 'competition_winner', 'proposal_review', 'incubating', 'business', 'graduated')),
    is_competition_winner BOOLEAN DEFAULT FALSE,
    budget_requested NUMERIC(15,2),
    budget_approved NUMERIC(15,2),
    profit_share_total NUMERIC(15,2) DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_startups_user_id ON startups(user_id);
CREATE INDEX IF NOT EXISTS idx_startups_advisor_id ON startups(advisor_id);
CREATE INDEX IF NOT EXISTS idx_startups_pipeline_stage ON startups(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_startups_pipeline_status ON startups(pipeline_status);

-- ═══════════════════════════════════════════
-- Competitions (Stage 3)
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS competitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(500) NOT NULL,
    description TEXT,
    date DATE NOT NULL,
    max_winners INTEGER NOT NULL DEFAULT 3,
    status VARCHAR(20) NOT NULL DEFAULT 'upcoming'
        CHECK (status IN ('upcoming', 'active', 'completed')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    winners_selected BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_competitions_status ON competitions(status);
CREATE INDEX IF NOT EXISTS idx_competitions_date ON competitions(date);

-- ═══════════════════════════════════════════
-- Competition Participants
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS competition_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
    startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
    is_winner BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (competition_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_participants_competition ON competition_participants(competition_id);
CREATE INDEX IF NOT EXISTS idx_comp_participants_startup ON competition_participants(startup_id);

-- ═══════════════════════════════════════════
-- Budget Requests (Stage 4)
-- Coordinator reviews and forwards to UIL (≤100k) or VP (>100k)
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS budget_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    category VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'forwarded_uil', 'forwarded_vp', 'approved', 'rejected')),
    coordinator_notes TEXT,
    coordinator_forwarded_at TIMESTAMP,
    approver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP,
    approver_notes TEXT,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_budget_requests_startup ON budget_requests(startup_id);
CREATE INDEX IF NOT EXISTS idx_budget_requests_status ON budget_requests(status);

-- ═══════════════════════════════════════════
-- Profit Reports (Stage 6)
-- 10% university profit share tracked quarterly
-- ═══════════════════════════════════════════
CREATE TABLE IF NOT EXISTS profit_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
    quarter VARCHAR(5) NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
    year INTEGER NOT NULL CHECK (year >= 2020),
    revenue NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (revenue >= 0),
    profit NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (profit >= 0),
    university_share NUMERIC(15,2) GENERATED ALWAYS AS (profit * 0.10) STORED,
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMP,
    UNIQUE (startup_id, quarter, year)
);

CREATE INDEX IF NOT EXISTS idx_profit_reports_startup ON profit_reports(startup_id);
CREATE INDEX IF NOT EXISTS idx_profit_reports_year ON profit_reports(year, quarter);
