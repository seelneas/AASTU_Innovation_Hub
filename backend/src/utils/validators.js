const { body } = require('express-validator');
const { PASSWORD_REGEX, PASSWORD_MESSAGE } = require('./passwordPolicy');
const { ALLOWED_EMAIL_MESSAGE, isAllowedInstitutionalEmail } = require('./emailPolicy');

exports.registerValidator = [
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 3, max: 100 }).withMessage('Full name must be 3-100 characters')
    .matches(/^[a-zA-Z\s]+$/).withMessage('Letters and spaces only'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail()
    .custom((value) => {
      if (!isAllowedInstitutionalEmail(value)) {
        throw new Error(ALLOWED_EMAIL_MESSAGE);
      }
      return true;
    }),

  body('password')
    .notEmpty().withMessage('Password is required')
    .matches(PASSWORD_REGEX).withMessage(PASSWORD_MESSAGE),

  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^(\+251|0)[1-9]\d{8}$/).withMessage('Format: +251XXXXXXXXX or 09XXXXXXXX')
];

exports.loginValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 1 }).withMessage('Password cannot be empty')
];
