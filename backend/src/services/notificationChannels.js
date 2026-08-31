const nodemailer = require('nodemailer');
const axios = require('axios');
const { getRuntimeSettings } = require('./adminSettingsService');

const isEmailEnabled = () => process.env.NOTIFY_EMAIL_ENABLED === 'true' && getRuntimeSettings().notifications.emailNotifications;
const isSmsEnabled = () => process.env.NOTIFY_SMS_ENABLED === 'true';
const isWhatsAppEnabled = () => Boolean(
  process.env.WHATSAPP_ACCESS_TOKEN &&
  process.env.WHATSAPP_PHONE_NUMBER_ID
);
const isWhatsAppOtpEnabled = () => isWhatsAppEnabled() && Boolean(process.env.WHATSAPP_OTP_TEMPLATE);
const getSmtpPassword = () => process.env.SMTP_PASS || process.env.SMTP_PASSWORD || '';
const getSmtpFrom = () => process.env.SMTP_FROM || process.env.NOTIFY_EMAIL_FROM || getRuntimeSettings().email.smtpUser || 'no-reply@gauamrut.local';

const normalizeWhatsAppNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  const countryCode = process.env.WHATSAPP_COUNTRY_CODE || '91';
  return digits.startsWith(countryCode) && digits.length > 10 ? digits : `${countryCode}${digits}`;
};

const sendWhatsAppTemplate = async ({ to, templateName, parameters = [], languageCode }) => {
  if (!isWhatsAppEnabled() || !to || !templateName) return false;
  const version = process.env.WHATSAPP_API_VERSION || 'v23.0';
  const components = parameters.length ? [{
    type: 'body',
    parameters: parameters.map((value) => ({ type: 'text', text: String(value) }))
  }] : [];
  const response = await axios.post(
    `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      messaging_product: 'whatsapp',
      to: normalizeWhatsAppNumber(to),
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode || process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
        components
      }
    },
    { headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` }, timeout: 15000 }
  );
  return response.data;
};

const getEmailTransport = () => {
  if (!isEmailEnabled()) return null;

  const settings = getRuntimeSettings().email;
  return nodemailer.createTransport({
    host: settings.smtpHost || process.env.SMTP_HOST,
    port: parseInt(settings.smtpPort || process.env.SMTP_PORT || '587', 10),
    secure: settings.smtpSecure === 'ssl',
    requireTLS: settings.smtpSecure === 'tls',
    auth: (settings.smtpUser || process.env.SMTP_USER)
      ? {
          user: settings.smtpUser || process.env.SMTP_USER,
          pass: getSmtpPassword()
        }
      : undefined
  });
};

const sendEmailNotification = async ({ to, subject, message }) => {
  if (!isEmailEnabled() || !to) return false;

  const transport = getEmailTransport();
  if (!transport) return;

  await transport.sendMail({
    from: getSmtpFrom(),
    to,
    subject,
    text: message
  });
  return true;
};

const sendWhatsAppOtp = async ({ to, otp }) => {
  if (!isWhatsAppEnabled() || !process.env.WHATSAPP_OTP_TEMPLATE || !to) return false;

  const version = process.env.WHATSAPP_API_VERSION || 'v23.0';
  await axios.post(
    `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      messaging_product: 'whatsapp',
      to: normalizeWhatsAppNumber(to),
      type: 'template',
      template: {
        name: process.env.WHATSAPP_OTP_TEMPLATE,
        language: { code: process.env.WHATSAPP_OTP_LANGUAGE || 'en' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: otp }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] }
        ]
      }
    },
    { headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` } }
  );
  return true;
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
  sendSmsNotification,
  sendWhatsAppOtp,
  sendWhatsAppTemplate,
  isEmailEnabled,
  getEmailTransport,
  getSmtpPassword,
  getSmtpFrom,
  isWhatsAppEnabled,
  isWhatsAppOtpEnabled
};
