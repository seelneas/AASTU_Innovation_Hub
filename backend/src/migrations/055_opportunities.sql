-- Opportunities posted by coordinators/mentors, visible to all innovators
CREATE TABLE IF NOT EXISTS opportunities (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT        NOT NULL,
  description TEXT,
  type        TEXT        NOT NULL DEFAULT 'other'
                CHECK (type IN ('hackathon','grant','competition','conference','other')),
  deadline    TEXT,                          -- human-readable or ISO string from scraper
  url         TEXT,
  source      TEXT,
  posted_by   UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_opportunities_created ON opportunities(created_at DESC);
