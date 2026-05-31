-- Add urgent flag to events table
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS is_urgent BOOLEAN NOT NULL DEFAULT FALSE;

-- Track per-registration whether the 24h reminder email has been sent
ALTER TABLE event_registrations
  ADD COLUMN IF NOT EXISTS reminder_email_sent_at TIMESTAMPTZ;
