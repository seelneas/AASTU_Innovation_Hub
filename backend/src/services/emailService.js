const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_PORT == 465, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text content
 * @param {string} options.html - HTML content
 */
const sendEmail = async (options) => {
  const mailOptions = {
    from: `"AASTU Innovation Hub" <${process.env.EMAIL_FROM}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[EMAIL] Sent to ${options.to}: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`[EMAIL] Error sending to ${options.to}:`, error);
    // In development, we might want to log it but not fail the whole request
    // if SMTP is not configured yet.
    if (process.env.NODE_ENV === 'development') {
      console.log('--- DEVELOPMENT EMAIL LOG ---');
      console.log(`To: ${options.to}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`Content: ${options.text}`);
      console.log('-----------------------------');
    }
    throw error;
  }
};

/**
 * Send verification OTP email
 */
const sendVerificationOTP = async (email, otp) => {
  await sendEmail({
    to: email,
    subject: 'Email Verification Code - AASTU Innovation Hub',
    text: `Your verification code is: ${otp}. It will expire in 15 minutes.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>Welcome to the AASTU Innovation Hub! Please use the following code to verify your email address:</p>
        <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; border-radius: 5px; color: #1a237e;">
          ${otp}
        </div>
        <p>This code will expire in 15 minutes. If you did not request this, please ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation & Incubation Center</p>
      </div>
    `,
  });
};

/**
 * Send verification link email
 */
const sendVerificationLink = async (email, token) => {
  const link = `${process.env.FRONTEND_URL}/verify-email/${token}`;
  await sendEmail({
    to: email,
    subject: 'Verify Your Email - AASTU Innovation Hub',
    text: `Please verify your email by clicking this link: ${link}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>Thank you for registering! Please click the button below to verify your email address:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${link}" style="background-color: #d4af37; color: #1a237e; padding: 15px 25px; text-decoration: none; font-weight: bold; border-radius: 5px; display: inline-block;">Verify Email Address</a>
        </div>
        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #1a237e;">${link}</p>
        <p>This link will expire in 24 hours. If you did not request this, please ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation & Incubation Center</p>
      </div>
    `,
  });
};

/**
 * Send password reset OTP email
 */
const sendPasswordResetOTP = async (email, otp) => {
  await sendEmail({
    to: email,
    subject: 'Password Reset Code - AASTU Innovation Hub',
    text: `Your password reset code is: ${otp}. It will expire in 15 minutes.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>You requested to reset your password. Please use the following code to complete the process:</p>
        <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; border-radius: 5px; color: #d4af37;">
          ${otp}
        </div>
        <div style="text-align: center; margin: 25px 0;">
          <a href="${process.env.FRONTEND_URL}/reset-password?email=${email}" style="background-color: #d4af37; color: #1a237e; padding: 12px 20px; text-decoration: none; font-weight: bold; border-radius: 5px; display: inline-block;">Go to Reset Page</a>
        </div>
        <p>This code will expire in 15 minutes. If you did not request this, please ignore this email and your password will remain unchanged.</p>

        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation & Incubation Center</p>
      </div>
    `,
  });
};

/**
 * Send password reset email link (Fallback/Legacy)
 */
const sendPasswordResetEmail = async (email, token) => {
  const link = `${process.env.FRONTEND_URL}/reset-password/${token}`;
  await sendEmail({
    to: email,
    subject: 'Password Reset Request - AASTU Innovation Hub',
    text: `You requested a password reset. Click this link to reset your password: ${link}. This link will expire in 1 hour.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>You are receiving this because you (or someone else) have requested the reset of the password for your account.</p>
        <p>Please click on the following button to complete the process:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${link}" style="background-color: #d4af37; color: #1a237e; padding: 15px 25px; text-decoration: none; font-weight: bold; border-radius: 5px; display: inline-block;">Reset Password</a>
        </div>
        <p>If you did not request this, please ignore this email and your password will remain unchanged.</p>
        <p>This link will expire in 1 hour.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation & Incubation Center</p>
      </div>
    `,
  });
};

const sendInvestorInvite = async (email, fullName, companyName, tempPassword) => {
  const loginUrl = `${process.env.FRONTEND_URL}/login`;
  await sendEmail({
    to: email,
    subject: 'Welcome to AASTU Innovation Hub — Investor Account Created',
    text: `Dear ${fullName}, your investor application for ${companyName} has been approved. Login at ${loginUrl} with email: ${email} and temporary password: ${tempPassword}. You will be required to change it on first login.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>Dear <strong>${fullName}</strong>,</p>
        <p>Congratulations! Your investor application for <strong>${companyName}</strong> has been approved. An account has been created for you.</p>
        <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></p>
          <p style="margin: 8px 0 0;"><strong>Email:</strong> ${email}</p>
          <p style="margin: 8px 0 0;"><strong>Temporary Password:</strong> <code style="font-size: 16px; color: #d4af37;">${tempPassword}</code></p>
        </div>
        <p>You will be required to set a new password on your first login.</p>
        <p>As a verified investor partner, you can now browse incubating startups and express investment interest directly through the platform.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation &amp; Incubation Center</p>
      </div>
    `,
  });
};

module.exports = {
  sendEmail,
  sendVerificationOTP,
  sendVerificationLink,
  sendPasswordResetOTP,
  sendPasswordResetEmail,
  sendInvestorInvite,
};
