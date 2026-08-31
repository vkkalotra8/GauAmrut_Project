const crypto = require('crypto');
const { Op } = require('sequelize');
const { RegistrationOtp, User } = require('../models');
const { sendEmailNotification, sendWhatsAppOtp, isEmailEnabled, isWhatsAppOtpEnabled } = require('./notificationChannels');
const { getJwtSecret } = require('../utils/helpers');

const TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const hashOtp = (challengeId, otp) => crypto
  .createHash('sha256')
  .update(`${challengeId}:${otp}:${getJwtSecret()}`)
  .digest('hex');
const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const requestRegistrationOtp = async ({ email, mobile_number: mobileNumber }) => {
  if (!isEmailEnabled()) {
    const error = new Error('Email verification is not configured. Configure SMTP before accepting registrations.');
    error.statusCode = 503;
    throw error;
  }
  if (await User.findOne({ where: { email } })) {
    const error = new Error('User with this email already exists');
    error.statusCode = 409;
    throw error;
  }

  const id = crypto.randomUUID();
  const emailOtp = generateOtp();
  const whatsappOtp = isWhatsAppOtpEnabled() ? generateOtp() : null;
  await RegistrationOtp.destroy({ where: { email, mobile_number: mobileNumber, consumed_at: null } });
  await RegistrationOtp.create({
    id,
    email,
    mobile_number: mobileNumber,
    email_otp_hash: hashOtp(id, emailOtp),
    whatsapp_otp_hash: whatsappOtp ? hashOtp(id, whatsappOtp) : null,
    whatsapp_required: Boolean(whatsappOtp),
    expires_at: new Date(Date.now() + TTL_MINUTES * 60 * 1000)
  });

  try {
    await sendEmailNotification({
      to: email,
      subject: 'Verify your GauAmrut account',
      message: `Your GauAmrut email verification code is ${emailOtp}. It expires in ${TTL_MINUTES} minutes.`
    });
    if (whatsappOtp) await sendWhatsAppOtp({ to: mobileNumber, otp: whatsappOtp });
  } catch (error) {
    await RegistrationOtp.destroy({ where: { id } });
    const deliveryError = new Error('Could not deliver the verification code. Please try again.');
    deliveryError.statusCode = 502;
    throw deliveryError;
  }

  return { challenge_id: id, expires_in_seconds: TTL_MINUTES * 60, whatsapp_required: Boolean(whatsappOtp) };
};

const consumeRegistrationOtp = async ({ challengeId, email, mobileNumber, emailOtp, whatsappOtp }) => {
  const challenge = await RegistrationOtp.findOne({
    where: { id: challengeId, email, mobile_number: mobileNumber, consumed_at: null, expires_at: { [Op.gt]: new Date() } }
  });
  if (!challenge || challenge.attempts >= MAX_ATTEMPTS) {
    const error = new Error('Verification code is expired or invalid. Request a new code.');
    error.statusCode = 400;
    throw error;
  }
  const emailValid = hashOtp(challenge.id, emailOtp) === challenge.email_otp_hash;
  const mobileValid = !challenge.whatsapp_required || hashOtp(challenge.id, whatsappOtp || '') === challenge.whatsapp_otp_hash;
  if (!emailValid || !mobileValid) {
    await challenge.increment('attempts');
    const error = new Error('Incorrect verification code.');
    error.statusCode = 400;
    throw error;
  }
  await challenge.update({ consumed_at: new Date() });
  return { emailVerified: true, mobileVerified: challenge.whatsapp_required };
};

module.exports = { requestRegistrationOtp, consumeRegistrationOtp };
