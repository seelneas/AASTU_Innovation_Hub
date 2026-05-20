-- 028: Add per-window form configuration for student and staff application forms
ALTER TABLE application_windows
  ADD COLUMN IF NOT EXISTS student_form_config JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS staff_form_config   JSONB DEFAULT NULL;
