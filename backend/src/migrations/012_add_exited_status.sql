-- Allow 'exited' as a pipeline_status for startups that did not win Demo Day
ALTER TABLE startups
  DROP CONSTRAINT startups_pipeline_status_check;

ALTER TABLE startups
  ADD CONSTRAINT startups_pipeline_status_check
  CHECK (pipeline_status IN (
    'prototyping',
    'competition_ready',
    'competition_winner',
    'proposal_review',
    'incubating',
    'business',
    'graduated',
    'exited'
  ));
