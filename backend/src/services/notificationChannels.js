const nodemailer = require('nodemailer');

const isEmailEnabled = () => process.env.NOTIFY_EMAIL_ENABLED === 'true';
const isSmsEnabled = () => process.env.NOTIFY_SMS_ENABLED === 'true';

const getEmailTransport = () => {
  if (!isEmailEnabled()) return null;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      : undefined
  });
};

const sendEmailNotification = async ({ to, subject, message }) => {
  if (!isEmailEnabled() || !to) return;

  const transport = getEmailTransport();
  if (!transport) return;

  await transport.sendMail({
    from: process.env.NOTIFY_EMAIL_FROM || 'no-reply@gauamrut.local',
    to,
    subject,
    text: message
  });
};

const sendSmsNotification = async ({ to, message }) => {
  if (!isSmsEnabled() || !to) return;

  // Placeholder hook for SMS provider integration
  // Implement provider logic based on SMS_PROVIDER env value.
  if (process.env.SMS_PROVIDER) {
    // Example: integrate with an SMS API.
    return;
  }

  // Fallback: no-op
};

module.exports = {
  sendEmailNotification,
  sendSmsNotification
};
