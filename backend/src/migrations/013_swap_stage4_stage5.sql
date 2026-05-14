-- Swap pipeline_stage 4 (was Proposal & Budget) and 5 (was Incubation)
-- New order: 4 = Incubation, 5 = Proposal & Budget

UPDATE startups
SET pipeline_stage  = CASE pipeline_stage
                        WHEN 4 THEN 5
                        WHEN 5 THEN 4
                        ELSE pipeline_stage
                      END,
    pipeline_status = CASE pipeline_stage
                        WHEN 4 THEN 'proposal_review'
                        WHEN 5 THEN 'incubating'
                        ELSE pipeline_status
                      END
WHERE pipeline_stage IN (4, 5);
