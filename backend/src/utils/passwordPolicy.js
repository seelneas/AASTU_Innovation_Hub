/** 8+ chars, uppercase, lowercase, digit, symbol (non-alphanumeric) */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const PASSWORD_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol';

function validatePassword(password) {
  if (!password || typeof password !== 'string') {
    return { valid: false, message: 'Password is required' };
  }
  if (!PASSWORD_REGEX.test(password)) {
    return { valid: false, message: PASSWORD_MESSAGE };
  }
  return { valid: true, message: null };
}

module.exports = {
  PASSWORD_REGEX,
  PASSWORD_MESSAGE,
  validatePassword,
};
