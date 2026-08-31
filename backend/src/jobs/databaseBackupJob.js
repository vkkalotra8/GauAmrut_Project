const cron = require('node-cron');
const { getAdminSettings, runManualBackup } = require('../services/adminSettingsService');

let activeRun = null;

const localDateKey = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(date);

const localTime = (date = new Date()) => new Intl.DateTimeFormat('en-GB', {
  timeZone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
}).format(date);

const runScheduledBackupIfDue = async () => {
  if (activeRun) return activeRun;
  const settings = await getAdminSettings();
  if (!settings.backup.autoBackup) return null;

  const now = new Date();
  const lastBackupDate = settings.backup.lastBackupAt
    ? localDateKey(new Date(settings.backup.lastBackupAt))
    : null;
  if (lastBackupDate === localDateKey(now) || localTime(now) < settings.backup.backupTime) return null;

  activeRun = runManualBackup()
    .then((result) => {
      console.log(`Automatic database backup completed: ${result.backup.lastBackupFile}`);
      return result;
    })
    .catch((error) => {
      console.error('Automatic database backup failed:', error.message);
      throw error;
    })
    .finally(() => { activeRun = null; });
  return activeRun;
};

const startDatabaseBackupJob = () => {
  const task = cron.schedule('* * * * *', () => {
    runScheduledBackupIfDue().catch(() => undefined);
  }, {
    timezone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
    noOverlap: true,
    name: 'gauamrut-database-backup'
  });
  console.log('Database backup scheduler started.');
  return task;
};

module.exports = { startDatabaseBackupJob, runScheduledBackupIfDue };
