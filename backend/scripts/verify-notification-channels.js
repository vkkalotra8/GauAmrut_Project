require('dotenv').config();
const axios = require('axios');
const { sequelize } = require('../src/config/database');
const { initializeAdminSettings } = require('../src/services/adminSettingsService');
const {
  getEmailTransport,
  isWhatsAppOtpEnabled,
  sendEmailNotification,
  sendWhatsAppOtp
} = require('../src/services/notificationChannels');

const sendTests = process.argv.includes('--send');

const verifyEmail = async () => {
  const transport = getEmailTransport();
  if (!transport) throw new Error('Email notifications are disabled or SMTP is incomplete');
  await transport.verify();
  console.log('SMTP authentication and connection: OK');

  if (sendTests) {
    const recipient = String(process.env.NOTIFICATION_TEST_EMAIL || '').trim();
    if (!recipient) throw new Error('NOTIFICATION_TEST_EMAIL is required with --send');
    await sendEmailNotification({
      to: recipient,
      subject: 'GauAmrut production email verification',
      message: 'GauAmrut SMTP delivery is configured correctly.'
    });
    console.log('SMTP test delivery accepted: OK');
  }
};

const verifyWhatsApp = async () => {
  if (!isWhatsAppOtpEnabled()) {
    throw new Error('WhatsApp access token, phone-number ID, or OTP template is missing');
  }
  const version = process.env.WHATSAPP_API_VERSION || 'v23.0';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  await axios.get(`https://graph.facebook.com/${version}/${phoneNumberId}`, {
    params: { fields: 'display_phone_number,verified_name' },
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
    timeout: 15000
  });
  console.log('WhatsApp token and phone-number ID: OK');

  if (sendTests) {
    const recipient = String(process.env.NOTIFICATION_TEST_MOBILE || '').trim();
    if (!recipient) throw new Error('NOTIFICATION_TEST_MOBILE is required with --send');
    await sendWhatsAppOtp({ to: recipient, otp: '123456' });
    console.log('WhatsApp OTP template delivery accepted: OK');
  }
};

const main = async () => {
  await sequelize.authenticate();
  await initializeAdminSettings();
  await verifyEmail();
  await verifyWhatsApp();
  console.log(sendTests
    ? 'Notification configuration and live delivery checks passed.'
    : 'Notification configuration checks passed. Re-run with --send for live delivery.');
};

main()
  .catch((error) => {
    const providerMessage = error.response?.data?.error?.message;
    console.error(`Notification verification failed: ${providerMessage || error.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
