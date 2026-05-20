-- 027_remove_superadmin.sql
-- Remove SADMIN role: coordinator is now the highest role and inherits all
-- superadmin permissions. Also fills the schema gap for must_change_password.

-- Promote any existing SADMIN users to CRD before dropping the constraint
UPDATE users SET role = 'CRD' WHERE role = 'SADMIN';

-- Rebuild the role constraint without SADMIN
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('STU', 'MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES'));

-- Add must_change_password if it was never created (schema gap)
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE;
