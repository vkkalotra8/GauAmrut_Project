require('dotenv').config();
require('../src/models');

const { sequelize } = require('../src/config/database');
const { User } = require('../src/models');
const { hashPassword, validateEmail, isStrongPassword } = require('../src/utils/helpers');

const ensureAdmin = async () => {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');

  if (!validateEmail(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }

  if (!isStrongPassword(password)) {
    throw new Error('ADMIN_PASSWORD must contain at least 8 characters, uppercase, lowercase, and a number.');
  }

  await sequelize.authenticate();

  const result = await sequelize.transaction(async (transaction) => {
    const existingUser = await User.findOne({
      where: { email },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (existingUser && existingUser.role !== 'admin') {
      throw new Error('This email already belongs to a non-admin account. Refusing to change its role.');
    }

    const passwordHash = await hashPassword(password);

    if (existingUser) {
      await existingUser.update({
        password_hash: passwordHash,
        admin_role: 'super_admin',
        is_active: true,
        email_verified: true,
        mobile_verified: false,
        updated_at: new Date()
      }, { transaction });

      return { action: 'updated', id: existingUser.id };
    }

    const admin = await User.create({
      email,
      password_hash: passwordHash,
      role: 'admin',
      admin_role: 'super_admin',
      is_active: true,
      email_verified: true,
      mobile_verified: false
    }, { transaction });

    return { action: 'created', id: admin.id };
  });

  console.log(`Admin account ${result.action} successfully (user ID: ${result.id}, email: ${email}).`);
};

ensureAdmin()
  .catch((error) => {
    console.error(`Admin bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
