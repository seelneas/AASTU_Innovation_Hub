/** Mirrors backend passwordPolicy + registerValidator — keep in sync */

/** 8+ chars, uppercase, lowercase, digit, symbol */
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const PASSWORD_REQUIREMENT_MESSAGE =
  'Use 8+ characters with uppercase, lowercase, a number, and a symbol (e.g. ! @ # $)';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ALLOWED_EMAIL_DOMAINS = ['aastu.edu.et', 'aastustudent.edu.et'] as const;

export const ALLOWED_EMAIL_MESSAGE =
  'Use your AASTU email (@aastu.edu.et or @aastustudent.edu.et)';

export function isAllowedInstitutionalEmail(email: string): boolean {
  const v = sanitizeEmail(email);
  const domain = v.split('@')[1];
  return Boolean(domain && (ALLOWED_EMAIL_DOMAINS as readonly string[]).includes(domain));
}
const PHONE_RE = /^(\+251|0)[1-9]\d{8}$/;
const FULL_NAME_RE = /^[a-zA-Z\s]+$/;

/** Trim and collapse internal whitespace; strip control characters */
export function sanitizeText(value: string, maxLen = 200): string {
  return value
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
}

export function sanitizeEmail(value: string): string {
  return sanitizeText(value, 254).toLowerCase();
}

export function validateFullName(name: string): string | null {
  const v = sanitizeText(name, 100);
  if (!v) return 'Full name is required';
  if (v.length < 3 || v.length > 100) return 'Full name must be 3–100 characters';
  if (!FULL_NAME_RE.test(v)) return 'Use letters and spaces only';
  return null;
}

export function validateEmail(email: string): string | null {
  const v = sanitizeEmail(email);
  if (!v) return 'Email is required';
  if (!EMAIL_RE.test(v)) return 'Enter a valid email address';
  if (!isAllowedInstitutionalEmail(v)) return ALLOWED_EMAIL_MESSAGE;
  return null;
}

export function validatePhone(phone: string): string | null {
  const v = sanitizeText(phone, 20);
  if (!v) return 'Phone number is required';
  if (!PHONE_RE.test(v)) return 'Use format +251XXXXXXXXX or 09XXXXXXXX';
  return null;
}

export function getPasswordChecks(password: string) {
  return [
    { key: 'length', label: 'At least 8 characters', shortLabel: '8+ chars', met: password.length >= 8 },
    { key: 'upper', label: 'One uppercase letter', shortLabel: 'A–Z', met: /[A-Z]/.test(password) },
    { key: 'lower', label: 'One lowercase letter', shortLabel: 'a–z', met: /[a-z]/.test(password) },
    { key: 'digit', label: 'One number', shortLabel: '0–9', met: /\d/.test(password) },
    { key: 'symbol', label: 'One symbol', shortLabel: '!@#…', met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required';
  if (!PASSWORD_REGEX.test(password)) return PASSWORD_REQUIREMENT_MESSAGE;
  return null;
}

export function passwordMeetsRequirements(password: string): boolean {
  return PASSWORD_REGEX.test(password);
}

export interface RegisterFormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export type RegisterFieldErrors = Partial<
  Record<'fullName' | 'email' | 'phone' | 'password' | 'confirmPassword', string>
>;

export function validateRegisterStep1(
  values: Pick<RegisterFormValues, 'fullName' | 'email' | 'phone'>
): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const fullName = validateFullName(values.fullName);
  const email = validateEmail(values.email);
  const phone = validatePhone(values.phone);
  if (fullName) errors.fullName = fullName;
  if (email) errors.email = email;
  if (phone) errors.phone = phone;
  return errors;
}

export function validateRegisterStep2(
  values: Pick<RegisterFormValues, 'password' | 'confirmPassword'>
): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const pw = validatePassword(values.password);
  if (pw) errors.password = pw;
  if (!values.confirmPassword) errors.confirmPassword = 'Confirm your password';
  else if (values.password !== values.confirmPassword) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function buildRegisterPayload(values: RegisterFormValues) {
  return {
    full_name: sanitizeText(values.fullName, 100),
    email: sanitizeEmail(values.email),
    phone: sanitizeText(values.phone, 20),
    password: values.password,
  };
}
