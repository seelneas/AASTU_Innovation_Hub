/** Allowed institutional email domains for student registration */
const ALLOWED_EMAIL_DOMAINS = ['aastu.edu.et', 'aastustudent.edu.et'];

const ALLOWED_EMAIL_MESSAGE =
  'Use your AASTU email (@aastu.edu.et or @aastustudent.edu.et)';

function getEmailDomain(email) {
  if (!email || typeof email !== 'string') return null;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return parts[1];
}

function isAllowedInstitutionalEmail(email) {
  const domain = getEmailDomain(email);
  if (!domain) return false;
  return ALLOWED_EMAIL_DOMAINS.includes(domain);
}

function validateInstitutionalEmail(email) {
  if (!email || !String(email).trim()) {
    return { valid: false, message: 'Email is required' };
  }
  const basic = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!basic.test(email.trim())) {
    return { valid: false, message: 'Enter a valid email address' };
  }
  if (!isAllowedInstitutionalEmail(email)) {
    return { valid: false, message: ALLOWED_EMAIL_MESSAGE };
  }
  return { valid: true, message: null };
}

module.exports = {
  ALLOWED_EMAIL_DOMAINS,
  ALLOWED_EMAIL_MESSAGE,
  isAllowedInstitutionalEmail,
  validateInstitutionalEmail,
};
