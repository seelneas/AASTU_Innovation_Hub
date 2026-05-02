-- 003_rename_student_id_to_college.sql
-- Rename student_id to college and remove unique constraint if it exists
-- We also want to make it non-unique because multiple staff/students can be in the same college

ALTER TABLE users RENAME COLUMN student_id TO college;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_student_id_key;
DROP INDEX IF EXISTS idx_users_student_id;
CREATE INDEX IF NOT EXISTS idx_users_college ON users(college);
