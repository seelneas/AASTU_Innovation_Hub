const nodemailer = require('nodemailer');

let primaryTransporter = null;
let etherealTransporter = null;
let etherealAccount = null;
let smtpVerified = false;
let smtpVerifyError = null;

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_PASS !== 'your-gmail-app-password'
  );
}

function getSmtpPort() {
  return parseInt(process.env.SMTP_PORT || '587', 10);
}

/** Gmail requires From to match the authenticated mailbox */
function getFromAddress() {
  const host = (process.env.SMTP_HOST || '').toLowerCase();
  if (host.includes('gmail')) {
    return process.env.SMTP_USER;
  }
  return process.env.EMAIL_FROM || process.env.SMTP_USER || 'noreply@localhost';
}

function createPrimaryTransporter() {
  const port = getSmtpPort();
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    ...(port === 587 ? { requireTLS: true } : {}),
  });
}

function getPrimaryTransporter() {
  if (!primaryTransporter && isSmtpConfigured()) {
    primaryTransporter = createPrimaryTransporter();
  }
  return primaryTransporter;
}

async function getEtherealTransporter() {
  if (etherealTransporter) return etherealTransporter;
  etherealAccount = await nodemailer.createTestAccount();
  etherealTransporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: etherealAccount.user,
      pass: etherealAccount.pass,
    },
  });
  console.warn(
    '[EMAIL] Primary SMTP failed — using Ethereal test mail for development.',
    `Preview inbox: ${etherealAccount.web}`
  );
  return etherealTransporter;
}

function isDevelopment() {
  return process.env.NODE_ENV !== 'production';
}

function allowEtherealFallback() {
  return isDevelopment() && process.env.EMAIL_DEV_FALLBACK !== 'false';
}

function requireRealSmtp() {
  return process.env.EMAIL_REQUIRE_REAL_SMTP === 'true';
}

/**
 * Verify SMTP on server start (logs actionable errors).
 */
async function verifySmtpConnection() {
  if (!isSmtpConfigured()) {
    smtpVerifyError = new Error('SMTP_HOST, SMTP_USER, and SMTP_PASS are not set');
    console.warn('[EMAIL] SMTP not configured.', smtpVerifyError.message);
    if (allowEtherealFallback()) {
      await getEtherealTransporter();
      smtpVerified = true;
      console.warn('[EMAIL] Development will use Ethereal when primary SMTP is unavailable.');
    }
    return false;
  }

  try {
    const t = getPrimaryTransporter();
    await t.verify();
    smtpVerified = true;
    smtpVerifyError = null;
    console.log(`[EMAIL] SMTP ready (${process.env.SMTP_HOST}:${getSmtpPort()} as ${process.env.SMTP_USER})`);
    return true;
  } catch (err) {
    smtpVerified = false;
    smtpVerifyError = err;
    console.error('[EMAIL] SMTP verification failed:', err.message);
    if ((process.env.SMTP_HOST || '').includes('gmail')) {
      console.error(
        '[EMAIL] Gmail: enable 2-Step Verification, then create an App Password at',
        'https://myaccount.google.com/apppasswords — set SMTP_PASS to that 16-character password (not your login password).'
      );
    }
    if (allowEtherealFallback()) {
      await getEtherealTransporter();
      console.warn('[EMAIL] Development emails will use Ethereal until SMTP credentials are fixed.');
    }
    return false;
  }
}

/**
 * Send an email via primary SMTP, with optional Ethereal fallback in development.
 */
const sendEmail = async (options) => {
  const mailOptions = {
    from: `"AASTU Innovation Hub" <${getFromAddress()}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  };

  const attempts = [];

  if (isSmtpConfigured()) {
    attempts.push({ name: 'primary', transporter: getPrimaryTransporter() });
  }

  let lastError = null;

  for (const { name, transporter } of attempts) {
    if (!transporter) continue;
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log(`[EMAIL] Sent (${name}) to ${options.to}: ${info.messageId}`);
      return {
        channel: 'primary',
        messageId: info.messageId,
        previewUrl: null,
        deliveredToInbox: true,
      };
    } catch (error) {
      lastError = error;
      console.error(`[EMAIL] ${name} send failed for ${options.to}:`, error.message);
    }
  }

  if (allowEtherealFallback() && !requireRealSmtp()) {
    try {
      const t = await getEtherealTransporter();
      const info = await t.sendMail(mailOptions);
      const preview = nodemailer.getTestMessageUrl(info);
      console.warn(`[EMAIL] NOT delivered to ${options.to} — Gmail SMTP failed; using dev-only Ethereal.`);
      if (preview) {
        console.warn(`[EMAIL] Dev preview (open to read OTP): ${preview}`);
      }
      return {
        channel: 'ethereal',
        messageId: info.messageId,
        previewUrl: preview || null,
        deliveredToInbox: false,
      };
    } catch (error) {
      lastError = error;
      console.error(`[EMAIL] Ethereal fallback failed:`, error.message);
    }
  } else if (requireRealSmtp() && lastError) {
    console.error(
      '[EMAIL] EMAIL_REQUIRE_REAL_SMTP=true — fix Gmail App Password in SMTP_PASS (see https://myaccount.google.com/apppasswords)'
    );
  }

  if (isDevelopment()) {
    console.log('--- DEVELOPMENT EMAIL LOG (not delivered) ---');
    console.log(`To: ${options.to}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`Content: ${options.text}`);
    console.log('---------------------------------------------');
  }

  const err = lastError || new Error('Email could not be sent');
  err.code = 'EMAIL_SEND_FAILED';
  throw err;
};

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
          <a href="${process.env.FRONTEND_URL}/reset-password?email=${encodeURIComponent(email)}" style="background-color: #d4af37; color: #1a237e; padding: 12px 20px; text-decoration: none; font-weight: bold; border-radius: 5px; display: inline-block;">Go to Reset Page</a>
        </div>
        <p>This code will expire in 15 minutes. If you did not request this, please ignore this email and your password will remain unchanged.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation & Incubation Center</p>
      </div>
    `,
  });
};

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

const ROLE_LABELS = { MTR: 'Mentor', ADV: 'Advisor', UIL: 'UIL Staff', VP: 'Vice President', PRES: 'President', CRD: 'Coordinator' };

const sendStaffWelcome = async (email, fullName, role, tempPassword) => {
  const loginUrl = `${process.env.FRONTEND_URL}/login`;
  const roleLabel = ROLE_LABELS[role] || role;
  await sendEmail({
    to: email,
    subject: `Welcome to AASTU Innovation Hub — ${roleLabel} Account Created`,
    text: `Dear ${fullName}, an account has been created for you as ${roleLabel}. Login at ${loginUrl} with email: ${email} and temporary password: ${tempPassword}. You will be required to change it on first login.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <p>Dear <strong>${fullName}</strong>,</p>
        <p>An account has been created for you on the AASTU Innovation Hub as <strong>${roleLabel}</strong>.</p>
        <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></p>
          <p style="margin: 8px 0 0;"><strong>Email:</strong> ${email}</p>
          <p style="margin: 8px 0 0;"><strong>Temporary Password:</strong> <code style="font-size: 16px; color: #d4af37;">${tempPassword}</code></p>
        </div>
        <p>You will be required to set a new password on your first login.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation &amp; Incubation Center</p>
      </div>
    `,
  });
};

const sendUrgentEventAlert = async (user, event) => {
  const eventsUrl = `${process.env.FRONTEND_URL}/dashboard/innovator?tab=events`;
  const dateStr = new Date(event.date).toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  await sendEmail({
    to: user.email,
    subject: `[Urgent] ${event.title} — ${new Date(event.date).toLocaleDateString()}`,
    text: `Hi ${user.full_name}, an urgent event has been scheduled: "${event.title}" on ${dateStr}${event.location ? ` at ${event.location}` : ''}. Log in to view details: ${eventsUrl}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px;">
          <p style="margin: 0; font-weight: bold; color: #856404; font-size: 15px;">⚠ Urgent Event Notification</p>
        </div>
        <p>Hi <strong>${user.full_name}</strong>,</p>
        <p>An urgent event has been scheduled that requires your attention:</p>
        <div style="background: #f5f5f5; padding: 18px; border-radius: 8px; margin: 18px 0;">
          <p style="margin: 0 0 8px; font-size: 18px; font-weight: bold; color: #1a237e;">${event.title}</p>
          <p style="margin: 4px 0; color: #555;"><strong>Date:</strong> ${dateStr}</p>
          ${event.location ? `<p style="margin: 4px 0; color: #555;"><strong>Location:</strong> ${event.location}</p>` : ''}
          ${event.description ? `<p style="margin: 12px 0 0; color: #444;">${event.description}</p>` : ''}
        </div>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${eventsUrl}" style="background-color: #1a237e; color: #fff; padding: 13px 28px; text-decoration: none; font-weight: bold; border-radius: 6px; display: inline-block;">View Event Details</a>
        </div>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation &amp; Incubation Center</p>
      </div>
    `,
  });
};

const sendEventReminder = async (user, event) => {
  const eventsUrl = `${process.env.FRONTEND_URL}/dashboard/innovator?tab=events`;
  const dateStr = new Date(event.date).toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  await sendEmail({
    to: user.email,
    subject: `Reminder: "${event.title}" is tomorrow`,
    text: `Hi ${user.full_name}, this is a reminder that "${event.title}" is scheduled for tomorrow: ${dateStr}${event.location ? ` at ${event.location}` : ''}. Log in for details: ${eventsUrl}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1a237e; text-align: center;">AASTU Innovation Hub</h2>
        <div style="background: #e8f4fd; border: 1px solid #90caf9; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px;">
          <p style="margin: 0; font-weight: bold; color: #1565c0; font-size: 15px;">🔔 Event Reminder — Tomorrow</p>
        </div>
        <p>Hi <strong>${user.full_name}</strong>,</p>
        <p>This is a reminder that the following urgent event is happening <strong>tomorrow</strong>:</p>
        <div style="background: #f5f5f5; padding: 18px; border-radius: 8px; margin: 18px 0;">
          <p style="margin: 0 0 8px; font-size: 18px; font-weight: bold; color: #1a237e;">${event.title}</p>
          <p style="margin: 4px 0; color: #555;"><strong>Date:</strong> ${dateStr}</p>
          ${event.location ? `<p style="margin: 4px 0; color: #555;"><strong>Location:</strong> ${event.location}</p>` : ''}
          ${event.description ? `<p style="margin: 12px 0 0; color: #444;">${event.description}</p>` : ''}
        </div>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${eventsUrl}" style="background-color: #1a237e; color: #fff; padding: 13px 28px; text-decoration: none; font-weight: bold; border-radius: 6px; display: inline-block;">View Event Details</a>
        </div>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">&copy; 2026 AASTU Innovation &amp; Incubation Center</p>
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
  sendStaffWelcome,
  sendUrgentEventAlert,
  sendEventReminder,
  verifySmtpConnection,
  isSmtpConfigured,
};
