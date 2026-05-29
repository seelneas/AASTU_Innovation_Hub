-- Advisor assignment help requests: innovator escalates to coordinator
CREATE TABLE IF NOT EXISTS advisor_assignment_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id      UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  innovator_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message         TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'fulfilled', 'dismissed')),
  rejection_count INT NOT NULL DEFAULT 0,
  fulfilled_by    UUID REFERENCES users(id) ON DELETE SET NULL,
  fulfilled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (startup_id)
);

CREATE INDEX IF NOT EXISTS idx_aar_status ON advisor_assignment_requests(status);
CREATE INDEX IF NOT EXISTS idx_aar_innovator ON advisor_assignment_requests(innovator_id);
