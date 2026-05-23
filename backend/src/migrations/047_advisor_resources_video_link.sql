-- Allow video_link resources (YouTube embeds) — file_url/file_name become optional
ALTER TABLE advisor_resources
  ALTER COLUMN file_url  DROP NOT NULL,
  ALTER COLUMN file_name DROP NOT NULL;

ALTER TABLE advisor_resources
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Update the resource_type check to include video_link
ALTER TABLE advisor_resources
  DROP CONSTRAINT IF EXISTS advisor_resources_resource_type_check;

ALTER TABLE advisor_resources
  ADD CONSTRAINT advisor_resources_resource_type_check
    CHECK (resource_type IN ('video', 'document', 'video_link'));
