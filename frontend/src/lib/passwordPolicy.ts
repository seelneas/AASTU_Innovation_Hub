/** Mirrors backend/src/utils/passwordPolicy.js */
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const PASSWORD_HINT =
  'At least 8 characters with uppercase, lowercase, a number, and a symbol.';

export function validatePasswordClient(password: string): string | null {
  if (!password) return 'Password is required.';
  if (!PASSWORD_REGEX.test(password)) return PASSWORD_HINT;
  return null;
}
