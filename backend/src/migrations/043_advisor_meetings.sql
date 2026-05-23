CREATE TABLE IF NOT EXISTS advisor_meetings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advisor_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  startup_id       UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  title            VARCHAR(255) NOT NULL,
  description      TEXT,
  scheduled_at     TIMESTAMP NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  location         TEXT,
  status           VARCHAR(20) NOT NULL DEFAULT 'scheduled'
                     CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_advisor_meetings_advisor  ON advisor_meetings(advisor_id);
CREATE INDEX IF NOT EXISTS idx_advisor_meetings_startup  ON advisor_meetings(startup_id);
CREATE INDEX IF NOT EXISTS idx_advisor_meetings_schedule ON advisor_meetings(scheduled_at);
