const crypto = require('crypto');
const { AdminSetting } = require('../models');
const { sequelize } = require('../config/database');
const { createDatabaseBackup } = require('./backupService');

const SECTION_IDS = ['general', 'email', 'payment', 'notifications', 'security', 'backup'];

const createDefaultSettings = () => ({
  general: {
    platformName: 'GauAmrut',
    supportEmail: 'gauamrut.official@gmail.com',
    supportPhone: '+91 98765 43210',
    address: 'Gau Seva Bhavan, MG Road, Mumbai - 400001'
  },
  email: {
    smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtpPort: process.env.SMTP_PORT || '587',
    smtpUser: process.env.SMTP_USER || 'gauamrut.official@gmail.com',
    smtpSecure: process.env.SMTP_SECURE || 'tls'
  },
  payment: {
    upiEnabled: true,
    cardEnabled: false,
    bankEnabled: true,
    razorpayKeyId: '',
    razorpaySecret: ''
  },
  notifications: {
    emailNotifications: true,
    pushNotifications: true,
    reminderTime: '08:00'
  },
  security: {
    sessionTimeout: '30',
    maxLoginAttempts: '5',
    passwordMinLength: '8'
  },
  backup: {
    autoBackup: true,
    backupTime: '02:00',
    backupRetention: '30',
    lastBackup: 'Never',
    lastBackupAt: '',
    lastBackupFile: '',
    lastBackupSizeBytes: 0,
    lastBackupChecksum: '',
    lastBackupVerified: false,
    lastBackupOffsiteVerified: false
  }
});

const clone = (value) => JSON.parse(JSON.stringify(value));
let runtimeSettings = createDefaultSettings();

const normalizeBoolean = (value, fallback) => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true') {
      return true;
    }
    if (value.toLowerCase() === 'false') {
      return false;
    }
  }
  return fallback;
};

const normalizeText = (value, fallback) => {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed || fallback;
};

const normalizeNumberString = (value, fallback, min, max) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return String(Math.max(min, Math.min(max, parsed)));
};

const normalizeTime = (value, fallback) => {
  if (typeof value !== 'string') {
    return fallback;
  }
  return /^\d{2}:\d{2}$/.test(value) ? value : fallback;
};

const sanitizeSection = (section, payload = {}, fallbackSettings) => {
  const fallback = fallbackSettings[section];

  switch (section) {
    case 'general':
      return {
        platformName: normalizeText(payload.platformName, fallback.platformName),
        supportEmail: normalizeText(payload.supportEmail, fallback.supportEmail),
        supportPhone: normalizeText(payload.supportPhone, fallback.supportPhone),
        address: normalizeText(payload.address, fallback.address)
      };
    case 'email':
      return {
        smtpHost: normalizeText(payload.smtpHost, fallback.smtpHost),
        smtpPort: normalizeNumberString(payload.smtpPort, fallback.smtpPort, 1, 65535),
        smtpUser: normalizeText(payload.smtpUser, fallback.smtpUser),
        smtpSecure: ['tls', 'ssl', 'none'].includes(payload.smtpSecure) ? payload.smtpSecure : fallback.smtpSecure
      };
    case 'payment':
      return {
        upiEnabled: normalizeBoolean(payload.upiEnabled, fallback.upiEnabled),
        cardEnabled: false,
        bankEnabled: normalizeBoolean(payload.bankEnabled, fallback.bankEnabled),
        razorpayKeyId: typeof payload.razorpayKeyId === 'string'
          ? payload.razorpayKeyId.trim()
          : (payload.razorpayKey || fallback.razorpayKeyId || ''),
        razorpaySecret: typeof payload.razorpaySecret === 'string'
          && payload.razorpaySecret.trim()
          && !/^\*+$/.test(payload.razorpaySecret)
          ? payload.razorpaySecret.trim()
          : (fallback.razorpaySecret || '')
      };
    case 'notifications':
      return {
        emailNotifications: normalizeBoolean(payload.emailNotifications, fallback.emailNotifications),
        pushNotifications: normalizeBoolean(payload.pushNotifications, fallback.pushNotifications),
        reminderTime: normalizeTime(payload.reminderTime, fallback.reminderTime)
      };
    case 'security':
      return {
        sessionTimeout: normalizeNumberString(payload.sessionTimeout, fallback.sessionTimeout, 5, 1440),
        maxLoginAttempts: normalizeNumberString(payload.maxLoginAttempts, fallback.maxLoginAttempts, 1, 20),
        passwordMinLength: normalizeNumberString(payload.passwordMinLength, fallback.passwordMinLength, 8, 64)
      };
    case 'backup':
      return {
        autoBackup: normalizeBoolean(payload.autoBackup, fallback.autoBackup),
        backupTime: normalizeTime(payload.backupTime, fallback.backupTime),
        backupRetention: normalizeNumberString(payload.backupRetention, fallback.backupRetention, 1, 365),
        lastBackup: normalizeText(payload.lastBackup, fallback.lastBackup),
        lastBackupAt: typeof payload.lastBackupAt === 'string' ? payload.lastBackupAt : fallback.lastBackupAt,
        lastBackupFile: typeof payload.lastBackupFile === 'string' ? payload.lastBackupFile : fallback.lastBackupFile,
        lastBackupSizeBytes: Number.isFinite(Number(payload.lastBackupSizeBytes)) ? Number(payload.lastBackupSizeBytes) : fallback.lastBackupSizeBytes,
        lastBackupChecksum: typeof payload.lastBackupChecksum === 'string' ? payload.lastBackupChecksum : fallback.lastBackupChecksum,
        lastBackupVerified: normalizeBoolean(payload.lastBackupVerified, fallback.lastBackupVerified),
        lastBackupOffsiteVerified: normalizeBoolean(
          payload.lastBackupOffsiteVerified,
          fallback.lastBackupOffsiteVerified
        )
      };
    default:
      throw new Error('Invalid admin settings section');
  }
};

const getEncryptionKey = () => {
  const source = process.env.SETTINGS_ENCRYPTION_KEY
    || (process.env.NODE_ENV !== 'production' ? `development:${process.env.JWT_SECRET || 'gauamrut-local'}` : '');
  if (!source) {
    throw new Error('SETTINGS_ENCRYPTION_KEY is required in production');
  }
  return crypto.createHash('sha256').update(source).digest();
};

const encryptSecrets = (value) => {
  if (!value || Object.keys(value).length === 0) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return JSON.stringify({
    v: 1,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: encrypted.toString('base64')
  });
};

const decryptSecrets = (payload) => {
  if (!payload) return {};
  try {
    const parsed = JSON.parse(payload);
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(parsed.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
    return JSON.parse(Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'base64')),
      decipher.final()
    ]).toString('utf8'));
  } catch (error) {
    throw new Error('Admin settings secrets could not be decrypted; verify SETTINGS_ENCRYPTION_KEY');
  }
};

const splitStoredSection = (section, value) => {
  const publicData = clone(value);
  const secrets = {};
  if (section === 'payment') {
    if (publicData.razorpaySecret) secrets.razorpaySecret = publicData.razorpaySecret;
    delete publicData.razorpaySecret;
  }
  return { publicData, encryptedData: encryptSecrets(secrets) };
};

const readStoredSettings = async ({ transaction, lock = false } = {}) => {
  const defaults = createDefaultSettings();
  const rows = await AdminSetting.findAll({
    transaction,
    lock: lock && transaction ? transaction.LOCK.UPDATE : undefined
  });
  const bySection = new Map(rows.map((row) => [row.section, row]));
  return SECTION_IDS.reduce((acc, section) => {
    const row = bySection.get(section);
    const stored = row
      ? { ...row.settings_data, ...decryptSecrets(row.encrypted_data) }
      : defaults[section];
    acc[section] = sanitizeSection(section, stored, defaults);
    return acc;
  }, {});
};

const writeStoredSettings = async (settings, transaction) => {
  for (const section of SECTION_IDS) {
    const { publicData, encryptedData } = splitStoredSection(section, settings[section]);
    const existing = await AdminSetting.findByPk(section, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (existing) {
      await existing.update({
        settings_data: publicData,
        encrypted_data: encryptedData,
        version: existing.version + 1
      }, { transaction });
    } else {
      await AdminSetting.create({
        section,
        settings_data: publicData,
        encrypted_data: encryptedData,
        version: 1
      }, { transaction });
    }
  }
};

const toPublicSettings = (settings) => {
  const publicSettings = clone(settings);
  const hasSecret = Boolean(publicSettings.payment.razorpaySecret);
  delete publicSettings.payment.razorpaySecret;
  publicSettings.payment.razorpaySecretConfigured = hasSecret;
  return publicSettings;
};

const getAdminSettings = async () => {
  const settings = await readStoredSettings();
  runtimeSettings = settings;
  return toPublicSettings(settings);
};

const initializeAdminSettings = async () => {
  runtimeSettings = await sequelize.transaction(async (transaction) => {
    const count = await AdminSetting.count({ transaction });
    if (count === 0) {
      const initial = createDefaultSettings();
      await writeStoredSettings(initial, transaction);
      return initial;
    }
    return readStoredSettings({ transaction });
  });
  return clone(runtimeSettings);
};

const getRuntimeSettings = () => runtimeSettings;

const updateAdminSettingsSection = async (section, payload = {}) => {
  if (!SECTION_IDS.includes(section)) {
    throw new Error('Invalid admin settings section');
  }

  const nextSettings = await sequelize.transaction(async (transaction) => {
    const currentSettings = await readStoredSettings({ transaction, lock: true });
    const next = {
      ...currentSettings,
      [section]: sanitizeSection(section, payload, currentSettings)
    };
    await writeStoredSettings(next, transaction);
    return next;
  });
  runtimeSettings = nextSettings;
  return toPublicSettings(nextSettings);
};

const resetAdminSettingsSection = async (section) => {
  if (!SECTION_IDS.includes(section)) {
    throw new Error('Invalid admin settings section');
  }

  const defaults = createDefaultSettings();
  const nextSettings = await sequelize.transaction(async (transaction) => {
    const currentSettings = await readStoredSettings({ transaction, lock: true });
    const next = { ...currentSettings, [section]: clone(defaults[section]) };
    await writeStoredSettings(next, transaction);
    return next;
  });
  runtimeSettings = nextSettings;
  return toPublicSettings(nextSettings);
};

const runManualBackup = async () => {
  const currentSettings = await readStoredSettings();
  const backupResult = await createDatabaseBackup({
    retentionDays: Number(currentSettings.backup.backupRetention || 30)
  });
  const now = new Date();
  const formattedTimestamp = now.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const nextSettings = await sequelize.transaction(async (transaction) => {
    const latestSettings = await readStoredSettings({ transaction, lock: true });
    const next = {
      ...latestSettings,
      backup: {
        ...latestSettings.backup,
        lastBackup: formattedTimestamp,
        lastBackupAt: now.toISOString(),
        lastBackupFile: backupResult.file_name,
        lastBackupSizeBytes: backupResult.compressed_bytes,
        lastBackupChecksum: backupResult.checksum_sha256,
        lastBackupVerified: backupResult.verified,
        lastBackupOffsiteVerified: backupResult.offsite_verified
      }
    };
    await writeStoredSettings(next, transaction);
    return next;
  });
  runtimeSettings = nextSettings;
  return toPublicSettings(nextSettings);
};

module.exports = {
  SECTION_IDS,
  initializeAdminSettings,
  getRuntimeSettings,
  getAdminSettings,
  updateAdminSettingsSection,
  resetAdminSettingsSection,
  runManualBackup
};
