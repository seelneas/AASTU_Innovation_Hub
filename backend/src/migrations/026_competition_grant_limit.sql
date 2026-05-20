-- Add grant_limit to competitions so the coordinator can set the maximum
-- budget each winning startup is allowed to request during incubation.
-- When winners are selected, this value is copied to startups.grant_total.

ALTER TABLE competitions
  ADD COLUMN IF NOT EXISTS grant_limit NUMERIC(15,2) DEFAULT 500000 NOT NULL;
