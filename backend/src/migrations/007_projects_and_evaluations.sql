-- 007_projects_and_evaluations.sql
-- Tables for the 7-stage project pipeline and Mentor evaluations

-- Evaluations Table
CREATE TABLE IF NOT EXISTS evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES innovation_applications(id) ON DELETE CASCADE,
    evaluator_id UUID NOT NULL REFERENCES users(id),
    
    -- Rubric Scores (1 to 5 or 1 to 10)
    novelty_score INTEGER NOT NULL,
    feasibility_score INTEGER NOT NULL,
    market_potential_score INTEGER NOT NULL,
    team_capability_score INTEGER NOT NULL,
    
    -- Text Feedback
    evaluator_feedback TEXT,
    
    -- AI Assessment
    ai_score INTEGER,
    ai_feedback TEXT,
    ai_raw_response JSONB,
    
    -- Decision
    decision VARCHAR(30) NOT NULL CHECK (decision IN ('approved', 'rejected', 'revision_requested')),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_evaluations_application_id ON evaluations(application_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_evaluator_id ON evaluations(evaluator_id);

-- Projects Table (Represents the active 7-stage pipeline)
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES innovation_applications(id),
    student_id UUID NOT NULL REFERENCES users(id),
    
    -- Assigned Personnel
    mentor_id UUID REFERENCES users(id),
    advisor_id UUID REFERENCES users(id),
    
    -- Stage Management
    -- 0: Submission (Before Project creation)
    -- 1: Assessment (Before Project creation)
    -- 2: Prototyping
    -- 3: Competition
    -- 4: Proposal & Budget
    -- 5: Incubation
    -- 6: Business
    -- 7: Exit/Graduated
    current_stage INTEGER NOT NULL DEFAULT 2 CHECK (current_stage >= 2 AND current_stage <= 7),
    status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'terminated', 'graduated')),
    
    -- Snapshot data (copied from application for quick access)
    project_title VARCHAR(500) NOT NULL,
    short_summary TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_projects_student_id ON projects(student_id);
CREATE INDEX IF NOT EXISTS idx_projects_mentor_id ON projects(mentor_id);
CREATE INDEX IF NOT EXISTS idx_projects_stage ON projects(current_stage);

-- Prototype Logs Table (Stage 2 check-ins)
CREATE TABLE IF NOT EXISTS prototype_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    blockers TEXT,
    month_number INTEGER NOT NULL,
    
    -- Mentor Feedback
    mentor_feedback TEXT,
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_prototype_logs_project_id ON prototype_logs(project_id);
