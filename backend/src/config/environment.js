const PLACEHOLDER_PATTERNS = [
  /^change[-_ ]/i,
  /^your[_-]/i,
  /^gauamrut$/i,
  /^secret$/i,
  /^password$/i
];

const isPlaceholder = (value) => PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value));

const validateProductionEnvironment = () => {
  if (process.env.NODE_ENV !== 'production') return;

  const errors = [];
  const jwtSecret = String(process.env.JWT_SECRET || '').trim();
  const databasePassword = String(process.env.DB_PASSWORD || '');
  const emailEnabled = process.env.NOTIFY_EMAIL_ENABLED === 'true';
  const smtpPassword = String(process.env.SMTP_PASS || process.env.SMTP_PASSWORD || '');
  const settingsEncryptionKey = String(process.env.SETTINGS_ENCRYPTION_KEY || '').trim();
  const requireWhatsAppOtp = process.env.REQUIRE_WHATSAPP_OTP !== 'false';
  const whatsAppAccessToken = String(process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const whatsAppPhoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const whatsAppOtpTemplate = String(process.env.WHATSAPP_OTP_TEMPLATE || '').trim();

  if (jwtSecret.length < 32 || isPlaceholder(jwtSecret)) {
    errors.push('JWT_SECRET must be a non-placeholder secret of at least 32 characters');
  }
  if (!databasePassword || isPlaceholder(databasePassword)) {
    errors.push('DB_PASSWORD must be set to a non-placeholder value');
  }
  if (settingsEncryptionKey.length < 32 || isPlaceholder(settingsEncryptionKey)) {
    errors.push('SETTINGS_ENCRYPTION_KEY must be a non-placeholder secret of at least 32 characters');
  }
  if (emailEnabled && (!smtpPassword || isPlaceholder(smtpPassword))) {
    errors.push('SMTP_PASS must be set to a non-placeholder value when email notifications are enabled');
  }
  if (requireWhatsAppOtp && (!whatsAppAccessToken || !whatsAppPhoneNumberId || !whatsAppOtpTemplate)) {
    errors.push('WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, and WHATSAPP_OTP_TEMPLATE are required for mobile verification');
  }

  if (errors.length) {
    throw new Error(`Invalid production environment: ${errors.join('; ')}`);
  }
};

module.exports = { validateProductionEnvironment };
