const env = require('../config/env');

let transporter = null;
function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    // eslint-disable-next-line global-require
    transporter = require('nodemailer').createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined });
  }
  return transporter;
}

async function sendPasswordReset(to, resetUrl) {
  const t = getTransporter();
  if (t) {
    await t.sendMail({ from: env.smtp.from, to, subject: 'Reset your password', text: `Use this link to choose a new password (valid for 30 minutes):\n\n${resetUrl}\n\nIf you did not request this, ignore this email.` });
    return;
  }
  if (!env.isProd && !env.isTest) {
    // Development convenience only: SMTP is not configured, so show the link in the server console.
    console.warn(`[mail] SMTP not configured. DEV-ONLY password reset link for ${to}: ${resetUrl}`);
  } else if (env.isProd) {
    console.error('[mail] SMTP is not configured: password reset email was NOT sent. Set SMTP_* variables.');
  }
}
module.exports = { sendPasswordReset };
