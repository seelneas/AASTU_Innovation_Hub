-- Event audience targeting, RSVP logistics, and day-of attendance

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS audience_mode VARCHAR(20) NOT NULL DEFAULT 'optional'
    CHECK (audience_mode IN ('mandatory', 'optional')),
  ADD COLUMN IF NOT EXISTS pipeline_stages INTEGER[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS requires_bus BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE event_registrations
  ADD COLUMN IF NOT EXISTS startup_id UUID REFERENCES startups(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS registration_type VARCHAR(20) NOT NULL DEFAULT 'rsvp'
    CHECK (registration_type IN ('mandatory', 'rsvp')),
  ADD COLUMN IF NOT EXISTS rsvp_status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
    CHECK (rsvp_status IN ('assigned', 'confirmed', 'declined')),
  ADD COLUMN IF NOT EXISTS needs_bus BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30),
  ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_event_registrations_startup ON event_registrations(startup_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_type ON event_registrations(registration_type);

CREATE TABLE IF NOT EXISTS event_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'absent'
    CHECK (status IN ('present', 'absent', 'excused')),
  needs_bus BOOLEAN NOT NULL DEFAULT FALSE,
  on_bus BOOLEAN,
  called BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  checked_in_at TIMESTAMP,
  checked_in_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(event_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_event_attendance_event ON event_attendance(event_id);
