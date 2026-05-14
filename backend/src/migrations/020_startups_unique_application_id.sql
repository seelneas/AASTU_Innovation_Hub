-- 020_startups_unique_application_id.sql
-- Add unique constraint on startups.application_id so the window automation
-- service can use ON CONFLICT DO NOTHING for idempotent startup creation.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'startups_application_id_key'
      AND conrelid = 'startups'::regclass
  ) THEN
    ALTER TABLE startups ADD CONSTRAINT startups_application_id_key UNIQUE (application_id);
  END IF;
END $$;
