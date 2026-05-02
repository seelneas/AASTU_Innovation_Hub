const { body } = require('express-validator');

exports.registerValidator = [
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 3, max: 100 }).withMessage('Full name must be 3-100 characters')
    .matches(/^[a-zA-Z\s]+$/).withMessage('Letters and spaces only'),
  
  body('college')
    .trim()
    .notEmpty().withMessage('School / College is required'),
  
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Minimum 8 characters')
    .matches(/[A-Z]/).withMessage('Must contain one uppercase letter')
    .matches(/[a-z]/).withMessage('Must contain one lowercase letter')
    .matches(/\d/).withMessage('Must contain one number'),
  
  body('department')
    .trim()
    .notEmpty().withMessage('Department is required')
    .isIn(['Software Engineering', 'Electro Mechanical', 'Electrical Engineering', 'Mechanical Engineering', 'Chemical Engineering', 'Environmental Engineering', 'Civil Engineering', 'Architecture', 'Mining Engineering', 'Biotechnology', 'Food Science', 'Geology', 'Others'])
    .withMessage('Invalid department'),
  
  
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
