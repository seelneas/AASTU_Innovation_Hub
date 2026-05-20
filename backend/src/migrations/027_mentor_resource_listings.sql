-- Mentor-posted resource listings that innovators in MVP stage can browse and request from.
CREATE TABLE IF NOT EXISTS mentor_resource_listings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR(200) NOT NULL,
  resource_type VARCHAR(30)  NOT NULL CHECK (resource_type IN ('lab_access', 'materials', 'equipment', 'other')),
  description   TEXT,
  quantity      VARCHAR(50),
  location      VARCHAR(150),
  is_available  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resource_listings_mentor   ON mentor_resource_listings(mentor_id);
CREATE INDEX IF NOT EXISTS idx_resource_listings_avail    ON mentor_resource_listings(is_available);

-- Add optional foreign key linking a resource_request to the listing it came from
ALTER TABLE resource_requests
  ADD COLUMN IF NOT EXISTS listing_id UUID REFERENCES mentor_resource_listings(id) ON DELETE SET NULL;
