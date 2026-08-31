require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { sequelize } = require('../src/config/database');
const { User } = require('../src/models');
const { validateEmail, hashPassword, comparePassword } = require('../src/utils/helpers');

const validateAdminPassword = (password) => (
  typeof password === 'string'
  && password.length >= 14
  && /[a-z]/.test(password)
  && /[A-Z]/.test(password)
  && /\d/.test(password)
  && /[^a-zA-Z0-9]/.test(password)
);

const readNewPassword = () => {
  const direct = process.env.ADMIN_NEW_PASSWORD;
  const passwordFile = process.env.ADMIN_NEW_PASSWORD_FILE;
  if (direct && passwordFile) {
    throw new Error('Set only one of ADMIN_NEW_PASSWORD or ADMIN_NEW_PASSWORD_FILE');
  }
  if (passwordFile) {
    const resolved = path.resolve(passwordFile);
    return fs.readFileSync(resolved, 'utf8').replace(/[\r\n]+$/, '');
  }
  return String(direct || '');
};

const rotateAdminPassword = async () => {
  if (process.argv.length > 2) {
    throw new Error('Do not pass passwords as command-line arguments; use an environment variable or secret file');
  }
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = readNewPassword();

  if (!validateEmail(email)) throw new Error('ADMIN_EMAIL must be a valid email address');
  if (!validateAdminPassword(password)) {
    throw new Error('The new admin password must be at least 14 characters and include uppercase, lowercase, number, and symbol characters');
  }

  await sequelize.authenticate();
  await sequelize.transaction(async (transaction) => {
    const admin = await User.findOne({
      where: { email },
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!admin || admin.role !== 'admin') throw new Error('Existing administrator account not found');
    if (!admin.is_active) throw new Error('Administrator account is inactive');
    if (await comparePassword(password, admin.password_hash)) {
      throw new Error('The new administrator password must differ from the current password');
    }
    await admin.update({
      password_hash: await hashPassword(password),
      updated_at: new Date()
    }, { transaction });
  });

  console.log(`Administrator password rotated successfully for ${email}. No password value was displayed.`);
};

if (require.main === module) {
  rotateAdminPassword()
    .catch((error) => {
      console.error(`Administrator password rotation failed: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}

module.exports = { validateAdminPassword, readNewPassword, rotateAdminPassword };
