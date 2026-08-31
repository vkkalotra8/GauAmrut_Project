const cron = require('node-cron');
const { processWhatsAppOutbox } = require('../services/whatsAppAlertService');

const startWhatsAppOutboxJob = () => {
  if (process.env.WHATSAPP_ALERTS_ENABLED === 'false') return null;
  const run = () => processWhatsAppOutbox().catch((error) => console.error('WhatsApp outbox failed:', error.message));
  run();
  return cron.schedule(process.env.WHATSAPP_OUTBOX_CRON || '* * * * *', run, {
    timezone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
    noOverlap: true,
    name: 'gauamrut-whatsapp-outbox'
  });
};

module.exports = { startWhatsAppOutboxJob };
