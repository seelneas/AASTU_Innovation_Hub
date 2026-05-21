#!/usr/bin/env node
/**
 * Test SMTP / Ethereal fallback. Usage: node src/scripts/test_email.js you@example.com
 */
require('dotenv').config();
const { verifySmtpConnection, sendVerificationOTP } = require('../services/emailService');

async function main() {
  const to = process.argv[2] || process.env.SMTP_USER;
  if (!to) {
    console.error('Usage: node src/scripts/test_email.js recipient@email.com');
    process.exit(1);
  }

  await verifySmtpConnection();
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  console.log(`Sending test OTP ${otp} to ${to}...`);
  await sendVerificationOTP(to, otp);
  console.log('Done. Check inbox, spam, or backend log for Ethereal preview URL.');
}

main().catch((err) => {
  console.error('Test failed:', err.message);
  process.exit(1);
});
