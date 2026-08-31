const cron = require('node-cron');
const { MonthlyBill } = require('../models');
const { generateMonthlyBills, previousMonthStart } = require('../services/monthlyBillingService');
const { queueMonthlyBillingAlerts } = require('../services/whatsAppAlertService');

let activeRun = null;

const runMonthlyBilling = async () => {
  if (activeRun) return activeRun;
  activeRun = generateMonthlyBills()
    .then((result) => {
      console.log(`Monthly billing completed for ${result.billing_month}: ${result.bills_generated} bills.`);
      return queueMonthlyBillingAlerts(result.billing_month).then((alertsQueued) => ({ ...result, alerts_queued: alertsQueued }));
    })
    .catch((error) => {
      console.error('Monthly billing failed:', error.message);
      throw error;
    })
    .finally(() => { activeRun = null; });
  return activeRun;
};

const startMonthlyBillingJob = async () => {
  if (process.env.MONTHLY_BILLING_ENABLED === 'false') {
    console.log('Monthly billing job is disabled.');
    return null;
  }

  const targetMonth = previousMonthStart();
  if (await MonthlyBill.count({ where: { billing_month: targetMonth } }) === 0) {
    await runMonthlyBilling();
  }

  const schedule = process.env.MONTHLY_BILLING_CRON || '5 0 1 * *';
  const task = cron.schedule(schedule, runMonthlyBilling, {
    timezone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
    noOverlap: true,
    name: 'gauamrut-monthly-billing'
  });
  console.log(`Monthly billing scheduled with cron "${schedule}".`);
  return task;
};

module.exports = { startMonthlyBillingJob, runMonthlyBilling };
