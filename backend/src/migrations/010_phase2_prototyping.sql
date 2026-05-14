-- Phase 2: 12-Month Prototyping Stage
-- Adds rubrics, assessments, events, registrations, resource requests, demo day results

-- Weighted rubric templates (coordinator-defined, reusable across prototyping + incubation)
CREATE TABLE IF NOT EXISTS evaluation_rubrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  phase VARCHAR(20) NOT NULL CHECK (phase IN ('prototyping', 'incubation')),
  criteria JSONB NOT NULL,  -- [{name, weight, description}] weights must sum to 100
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Mentor evaluations of startups against a rubric
CREATE TABLE IF NOT EXISTS rubric_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rubric_id UUID NOT NULL REFERENCES evaluation_rubrics(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_label VARCHAR(50) NOT NULL,  -- e.g. "Month 3", "Q2 2026"
  scores JSONB NOT NULL,              -- [{criterion_name, score (1-5), comment}]
  weighted_score NUMERIC(5,2),        -- computed by controller: sum(score * weight/100) * 5
  overall_comment TEXT,
  submitted_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rubric_assessments_startup ON rubric_assessments(startup_id);
CREATE INDEX IF NOT EXISTS idx_rubric_assessments_mentor ON rubric_assessments(mentor_id);

-- Events: trainings, workshops, demo days
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('training','workshop','demo_day','competition','other')),
  phase VARCHAR(20) NOT NULL CHECK (phase IN ('prototyping','incubation')),
  date TIMESTAMP NOT NULL,
  location VARCHAR(255),
  organizer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  max_attendees INT,
  is_demo_day BOOLEAN DEFAULT FALSE,
  rubric_id UUID REFERENCES evaluation_rubrics(id) ON DELETE SET NULL,  -- judging rubric for demo day
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
CREATE INDEX IF NOT EXISTS idx_events_phase ON events(phase);

-- Who registered for which event
CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  registered_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON event_registrations(user_id);

-- Resource requests from startups (lab access, materials, equipment)
CREATE TABLE IF NOT EXISTS resource_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type VARCHAR(30) NOT NULL CHECK (resource_type IN ('lab_access','materials','equipment','other')),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  quantity VARCHAR(100),
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  mentor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  mentor_notes TEXT,
  reviewed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resource_requests_startup ON resource_requests(startup_id);
CREATE INDEX IF NOT EXISTS idx_resource_requests_mentor ON resource_requests(mentor_id);
CREATE INDEX IF NOT EXISTS idx_resource_requests_status ON resource_requests(status);

-- Demo day results: coordinator records final rankings + selects top 10 winners
CREATE TABLE IF NOT EXISTS demo_day_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  rank INT,
  total_score NUMERIC(5,2),
  judge_notes TEXT,
  is_winner BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(event_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_demo_day_results_event ON demo_day_results(event_id);
