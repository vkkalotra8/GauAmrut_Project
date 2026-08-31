const { Op } = require('sequelize');
const { WhatsAppOutbox, Customer, MonthlyBill } = require('../models');
const { sendWhatsAppTemplate, isWhatsAppEnabled } = require('./notificationChannels');

const queueTemplate = async ({ eventKey, mobileNumber, templateName, parameters }) => {
  if (!isWhatsAppEnabled() || !templateName || !mobileNumber) return false;
  await WhatsAppOutbox.findOrCreate({
    where: { event_key: String(eventKey).slice(0, 150) },
    defaults: {
      mobile_number: mobileNumber,
      template_name: templateName,
      parameters,
      next_attempt_at: new Date()
    }
  });
  return true;
};

const queueDeliveryAlerts = async ({ milkmanId, recordDate, shift, records, requestKey }) => {
  if (!process.env.WHATSAPP_DELIVERY_TEMPLATE || !records?.length) return 0;
  const customerIds = [...new Set(records.map((record) => Number(record.customer_id)))];
  const customers = await Customer.findAll({ where: { id: customerIds, milkman_id: milkmanId } });
  const recordsByCustomer = new Map();
  records.forEach((record) => {
    const list = recordsByCustomer.get(Number(record.customer_id)) || [];
    list.push(record);
    recordsByCustomer.set(Number(record.customer_id), list);
  });
  let queued = 0;
  for (const customer of customers) {
    const details = (recordsByCustomer.get(customer.id) || [])
      .map((record) => `${record.milk_type}: ${Number(record.quantity_liters).toFixed(2)}L`)
      .join(', ');
    const total = (recordsByCustomer.get(customer.id) || []).reduce((sum, record) => sum + Number(record.total_amount || 0), 0);
    if (await queueTemplate({
      eventKey: `delivery:${requestKey}:${customer.id}`,
      mobileNumber: customer.mobile_number,
      templateName: process.env.WHATSAPP_DELIVERY_TEMPLATE,
      parameters: [customer.full_name, recordDate, shift, details, total.toFixed(2)]
    })) queued += 1;
  }
  return queued;
};

const queuePaymentAlert = async ({ customer, payment, amountPaid, requestKey }) => queueTemplate({
  eventKey: `payment:${requestKey}:${customer.id}`,
  mobileNumber: customer.mobile_number,
  templateName: process.env.WHATSAPP_PAYMENT_TEMPLATE,
  parameters: [customer.full_name, Number(amountPaid).toFixed(2), Number(payment.total_amount || 0).toFixed(2), payment.payment_status]
});

const queueMonthlyBillingAlerts = async (billingMonth) => {
  if (!process.env.WHATSAPP_BILLING_TEMPLATE) return 0;
  const bills = await MonthlyBill.findAll({
    where: { billing_month: billingMonth },
    include: [{ model: Customer, attributes: ['id', 'full_name', 'mobile_number'] }]
  });
  let queued = 0;
  for (const bill of bills) {
    if (await queueTemplate({
      eventKey: `bill:${bill.customer_id}:${billingMonth}`,
      mobileNumber: bill.Customer?.mobile_number,
      templateName: process.env.WHATSAPP_BILLING_TEMPLATE,
      parameters: [bill.Customer?.full_name || 'Customer', billingMonth.slice(0, 7), Number(bill.opening_balance).toFixed(2), Number(bill.milk_amount).toFixed(2), Number(bill.closing_balance).toFixed(2)]
    })) queued += 1;
  }
  return queued;
};

const processWhatsAppOutbox = async (limit = 50) => {
  if (!isWhatsAppEnabled()) return { sent: 0, failed: 0 };
  const staleTime = new Date(Date.now() - 10 * 60 * 1000);
  await WhatsAppOutbox.update({ status: 'pending' }, { where: { status: 'sending', updated_at: { [Op.lt]: staleTime } } });
  const rows = await WhatsAppOutbox.findAll({
    where: { status: { [Op.in]: ['pending', 'failed'] }, next_attempt_at: { [Op.lte]: new Date() }, attempts: { [Op.lt]: 6 } },
    order: [['created_at', 'ASC']],
    limit
  });
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const [claimed] = await WhatsAppOutbox.update(
      { status: 'sending', updated_at: new Date() },
      { where: { id: row.id, status: { [Op.in]: ['pending', 'failed'] } } }
    );
    if (!claimed) continue;
    try {
      await sendWhatsAppTemplate({ to: row.mobile_number, templateName: row.template_name, parameters: row.parameters });
      await row.update({ status: 'sent', attempts: row.attempts + 1, sent_at: new Date(), last_error: null, updated_at: new Date() });
      sent += 1;
    } catch (error) {
      const attempts = row.attempts + 1;
      await row.update({
        status: 'failed',
        attempts,
        next_attempt_at: new Date(Date.now() + Math.min(60, 2 ** attempts) * 60 * 1000),
        last_error: String(error.response?.data?.error?.message || error.message).slice(0, 500),
        updated_at: new Date()
      });
      failed += 1;
    }
  }
  return { sent, failed };
};

module.exports = { queueDeliveryAlerts, queuePaymentAlert, queueMonthlyBillingAlerts, processWhatsAppOutbox };
