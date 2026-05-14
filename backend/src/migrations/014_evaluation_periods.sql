-- Migration 014: Evaluation periods, startup milestones, and progress reports

CREATE TABLE IF NOT EXISTS evaluation_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label VARCHAR(100) NOT NULL,
  rubric_id UUID REFERENCES evaluation_rubrics(id) ON DELETE SET NULL,
  start_date TIMESTAMP NOT NULL,
  end_date TIMESTAMP NOT NULL,
  phase VARCHAR(20) NOT NULL DEFAULT 'prototyping' CHECK (phase IN ('prototyping', 'incubation')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evaluation_periods_phase ON evaluation_periods(phase);
CREATE INDEX IF NOT EXISTS idx_evaluation_periods_end_date ON evaluation_periods(end_date);

-- Per-startup milestone plan set by the innovator for a period
CREATE TABLE IF NOT EXISTS startup_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_period_id UUID NOT NULL REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  planned_deliverable TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(evaluation_period_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_startup_milestones_startup ON startup_milestones(startup_id);

-- Innovator progress report submitted before mentor evaluates
CREATE TABLE IF NOT EXISTS progress_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_period_id UUID NOT NULL REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed TEXT NOT NULL,
  blockers TEXT,
  next_steps TEXT,
  submitted_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(evaluation_period_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_reports_startup ON progress_reports(startup_id);
CREATE INDEX IF NOT EXISTS idx_progress_reports_period ON progress_reports(evaluation_period_id);

-- Link assessments back to periods and progress reports (nullable for backward compat)
ALTER TABLE rubric_assessments
  ADD COLUMN IF NOT EXISTS evaluation_period_id UUID REFERENCES evaluation_periods(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS progress_report_id UUID REFERENCES progress_reports(id) ON DELETE SET NULL;
