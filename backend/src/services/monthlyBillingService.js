const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const { Customer, Payment, MonthlyBill } = require('../models');
const { syncPaymentLedger } = require('./paymentService');

const toNumber = (value) => Number.parseFloat(value || 0);
const normalizeMonth = (value) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})/);
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) throw new Error('Billing month must use YYYY-MM format.');
  return `${match[1]}-${match[2]}-01`;
};
const previousMonthStart = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year').value);
  const month = Number(parts.find((part) => part.type === 'month').value);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  return `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, '0')}-01`;
};

const generateMonthlyBills = async (requestedMonth = null) => {
  const billingMonth = requestedMonth ? normalizeMonth(requestedMonth) : previousMonthStart();
  await syncPaymentLedger();
  const customers = await Customer.findAll({ where: { is_removed: false }, attributes: ['id', 'milkman_id'] });
  let generated = 0;
  const transaction = await sequelize.transaction();
  try {
    for (const customer of customers) {
      const payments = await Payment.findAll({
        where: { customer_id: customer.id, payment_month: { [Op.lte]: billingMonth } },
        order: [['payment_month', 'ASC']],
        transaction
      });
      const current = payments.find((payment) => String(payment.payment_month).slice(0, 10) === billingMonth);
      const earlier = payments.filter((payment) => String(payment.payment_month).slice(0, 10) < billingMonth);
      const openingBalance = earlier.reduce((sum, payment) => sum + Math.max(0, toNumber(payment.total_amount) - toNumber(payment.paid_amount)), 0);
      const milkAmount = toNumber(current?.total_amount);
      const paidAmount = toNumber(current?.paid_amount);
      const closingBalance = openingBalance + Math.max(0, milkAmount - paidAmount);

      if (!current && openingBalance <= 0) continue;
      await MonthlyBill.upsert({
        milkman_id: customer.milkman_id,
        customer_id: customer.id,
        billing_month: billingMonth,
        opening_balance: Number(openingBalance.toFixed(2)),
        milk_amount: Number(milkAmount.toFixed(2)),
        paid_amount: Number(paidAmount.toFixed(2)),
        closing_balance: Number(closingBalance.toFixed(2)),
        generated_at: new Date(),
        updated_at: new Date()
      }, { transaction });
      generated += 1;
    }
    await transaction.commit();
    return { billing_month: billingMonth, bills_generated: generated };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

module.exports = { generateMonthlyBills, normalizeMonth, previousMonthStart };
