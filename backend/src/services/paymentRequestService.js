const fs = require('fs/promises');
const path = require('path');
const { Op } = require('sequelize');
const { Customer, Milkman, User, Payment, PaymentRequest } = require('../models');
const { createNotification } = require('./notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');
const { NOTIFICATION_TYPES } = require('../config/constants');
const { applyPaymentAcrossLedger, syncPaymentLedger } = require('./paymentService');
const { getRuntimeSettings } = require('./adminSettingsService');

const LEGACY_STORE_PATH = path.join(__dirname, '..', 'data', 'payment-requests.json');
const SOURCES = ['cash', 'upi_qr', 'razorpay', 'bank_transfer'];
let legacyImportPromise = null;

const formatRequest = (request) => {
  const value = request?.get ? request.get({ plain: true }) : request;
  return {
    ...value,
    amount: Number(value?.amount || 0),
    payment_method: value?.payment_source === 'cash' ? 'cash' : 'online',
    upi_reference_id: value?.reference_id || null,
    milkman_note: value?.reviewer_note || ''
  };
};

const importLegacyRequests = async () => {
  if (legacyImportPromise) return legacyImportPromise;
  legacyImportPromise = (async () => {
    try {
      const legacy = JSON.parse(await fs.readFile(LEGACY_STORE_PATH, 'utf8'));
      for (const request of legacy.requests || []) {
        await PaymentRequest.findOrCreate({
          where: { legacy_source_id: request.id },
          defaults: {
            customer_id: request.customer_id,
            milkman_id: request.milkman_id,
            amount: request.amount,
            payment_source: request.payment_source || request.payment_method || 'cash',
            reference_id: request.reference_id || request.upi_reference_id || null,
            status: request.status || 'pending',
            risk_level: 'normal',
            risk_reasons: [],
            customer_note: request.customer_note || null,
            reviewer_note: request.milkman_note || null,
            reviewed_by: request.reviewed_by || null,
            reviewed_at: request.status === 'pending' ? null : request.updated_at,
            created_at: request.created_at || new Date(),
            updated_at: request.updated_at || new Date()
          }
        });
      }
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn(`Legacy payment request import skipped: ${error.message}`);
    }
  })();
  return legacyImportPromise;
};

const normalizeSource = (payload = {}) => {
  const raw = String(payload.payment_source || payload.payment_method || 'cash').trim().toLowerCase();
  if (raw === 'upi') return 'upi_qr';
  if (raw === 'card') return 'razorpay';
  if (raw === 'online') return 'bank_transfer';
  return SOURCES.includes(raw) ? raw : 'bank_transfer';
};

const isPaymentSourceEnabled = (paymentSource, paymentSettings, milkman) => ({
  cash: true,
  upi_qr: Boolean(paymentSettings.upiEnabled && milkman?.upi_id),
  // Razorpay remains unavailable until order creation and signed gateway callbacks are implemented.
  razorpay: false,
  bank_transfer: Boolean(paymentSettings.bankEnabled)
}[paymentSource] === true);

const createCustomerPaymentRequest = async (customer, payload = {}) => {
  await importLegacyRequests();
  const amount = Number.parseFloat(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    const error = new Error('Valid payment amount is required');
    error.statusCode = 400;
    throw error;
  }

  const paymentSource = normalizeSource(payload);
  const paymentSettings = getRuntimeSettings().payment;
  const milkman = await Milkman.findByPk(customer.milkman_id, { include: [{ model: User, attributes: ['id'] }] });
  if (!isPaymentSourceEnabled(paymentSource, paymentSettings, milkman)) {
    const error = new Error('This payment method is currently unavailable');
    error.statusCode = 400;
    throw error;
  }
  const referenceId = String(payload.reference_id || payload.upi_reference_id || '').trim();
  if (paymentSource !== 'cash' && !referenceId) {
    const error = new Error('Transaction reference is required for non-cash payments');
    error.statusCode = 400;
    throw error;
  }
  if (referenceId.length > 100) {
    const error = new Error('Transaction reference cannot exceed 100 characters');
    error.statusCode = 400;
    throw error;
  }

  await syncPaymentLedger({ milkmanId: customer.milkman_id, customerId: customer.id });
  const [totalDue, totalPaid, recentPending] = await Promise.all([
    Payment.sum('total_amount', { where: { milkman_id: customer.milkman_id, customer_id: customer.id } }),
    Payment.sum('paid_amount', { where: { milkman_id: customer.milkman_id, customer_id: customer.id } }),
    PaymentRequest.count({ where: { customer_id: customer.id, status: 'pending', created_at: { [Op.gte]: new Date(Date.now() - 10 * 60 * 1000) } } })
  ]);
  const outstanding = Math.max(0, Number(totalDue || 0) - Number(totalPaid || 0));
  if (outstanding <= 0 || amount > outstanding + 0.001) {
    const error = new Error(`Payment amount cannot exceed the outstanding balance of Rs ${outstanding.toFixed(2)}`);
    error.statusCode = 400;
    throw error;
  }

  if (referenceId) {
    const duplicate = await PaymentRequest.findOne({ where: { payment_source: paymentSource, reference_id: referenceId } });
    if (duplicate) {
      const error = new Error('This transaction reference has already been submitted');
      error.statusCode = 409;
      throw error;
    }
  }

  const riskReasons = [];
  if (amount >= 25000) riskReasons.push('High-value payment');
  else if (amount >= 10000) riskReasons.push('Elevated payment amount');
  if (recentPending > 0) riskReasons.push('Multiple requests submitted within 10 minutes');
  const riskLevel = amount >= 25000 || recentPending > 1 ? 'high' : riskReasons.length ? 'review' : 'normal';

  const request = await PaymentRequest.create({
    customer_id: customer.id,
    milkman_id: customer.milkman_id,
    amount: Number(amount.toFixed(2)),
    payment_source: paymentSource,
    reference_id: referenceId || null,
    risk_level: riskLevel,
    risk_reasons: riskReasons,
    customer_note: String(payload.note || payload.notes || '').trim() || null
  });

  if (milkman?.user_id) {
    await createNotification({
      recipientUserId: milkman.user_id,
      recipientRole: 'milkman',
      notificationType: NOTIFICATION_TYPES.OTHER,
      title: 'Payment waiting for verification',
      message: `${customer.full_name} submitted a ${paymentSource.replace('_', ' ')} payment of Rs ${amount.toFixed(2)}.`,
      relatedEntityId: request.id
    });
  }
  const formatted = formatRequest(request);
  emitToMilkman(customer.milkman_id, 'tracking:payment-request', formatted);
  emitToCustomer(customer.id, 'tracking:payment-request', formatted);
  return formatted;
};

const withNames = async (requests, includeMilkman = false) => {
  const customerIds = [...new Set(requests.map((request) => request.customer_id))];
  const milkmanIds = [...new Set(requests.map((request) => request.milkman_id))];
  const [customers, milkmen] = await Promise.all([
    Customer.findAll({ where: { id: customerIds.length ? customerIds : [0] }, attributes: ['id', 'full_name'] }),
    includeMilkman ? Milkman.findAll({ where: { id: milkmanIds.length ? milkmanIds : [0] }, attributes: ['id', 'full_name'] }) : []
  ]);
  const customerMap = new Map(customers.map((item) => [item.id, item.full_name]));
  const milkmanMap = new Map(milkmen.map((item) => [item.id, item.full_name]));
  return requests.map((request) => ({
    ...formatRequest(request),
    customer_name: customerMap.get(request.customer_id) || 'Unknown',
    ...(includeMilkman ? { milkman_name: milkmanMap.get(request.milkman_id) || 'Unknown' } : {})
  }));
};

const getCustomerRequestList = async (customer) => {
  await importLegacyRequests();
  const requests = await PaymentRequest.findAll({ where: { customer_id: customer.id }, order: [['created_at', 'DESC']] });
  return requests.map(formatRequest);
};

const getMilkmanRequestList = async (milkmanId, filters = {}) => {
  await importLegacyRequests();
  const where = { milkman_id: milkmanId };
  if (filters.status && filters.status !== 'all') where.status = filters.status;
  const requests = await PaymentRequest.findAll({ where, order: [['created_at', 'DESC']] });
  return withNames(requests);
};

const reviewPaymentRequest = async (milkmanId, requestId, payload = {}) => {
  const action = String(payload.action || '').trim().toLowerCase();
  if (!['approve', 'reject'].includes(action)) {
    const error = new Error('Valid review action is required');
    error.statusCode = 400;
    throw error;
  }

  const reviewerNote = String(payload.note || payload.notes || '').trim();
  if (action === 'approve') {
    const existingRequest = await PaymentRequest.findOne({ where: { id: requestId, milkman_id: milkmanId }, attributes: ['id', 'customer_id'] });
    if (existingRequest) {
      await syncPaymentLedger({ milkmanId, customerId: existingRequest.customer_id });
    }
  }

  const request = await PaymentRequest.sequelize.transaction(async (transaction) => {
    const lockedRequest = await PaymentRequest.findOne({
      where: { id: requestId, milkman_id: milkmanId },
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!lockedRequest) {
      const error = new Error('Payment request not found');
      error.statusCode = 404;
      throw error;
    }
    if (lockedRequest.status !== 'pending') {
      const error = new Error('Payment request has already been reviewed');
      error.statusCode = 409;
      throw error;
    }

    if (action === 'approve') {
      await applyPaymentAcrossLedger(milkmanId, lockedRequest.customer_id, {
        amount: Number(lockedRequest.amount),
        payment_method: lockedRequest.payment_source === 'cash' ? 'cash' : 'online',
        payment_source: lockedRequest.payment_source,
        upi_reference_id: lockedRequest.reference_id,
        notes: reviewerNote || `Verified payment request #${lockedRequest.id}`
      }, { transaction, skipSync: true });
    }

    await lockedRequest.update({
      status: action === 'approve' ? 'approved' : 'rejected',
      reviewer_note: reviewerNote || null,
      reviewed_by: milkmanId,
      reviewed_at: new Date(),
      updated_at: new Date()
    }, { transaction });
    return lockedRequest;
  });

  const customer = await Customer.findByPk(request.customer_id, { include: [{ model: User, attributes: ['id'] }] });
  if (customer?.user_id) {
    try {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.OTHER,
        title: request.status === 'approved' ? 'Payment verified' : 'Payment needs correction',
        message: request.status === 'approved'
          ? `Your payment of Rs ${Number(request.amount).toFixed(2)} was verified and posted to your ledger.`
          : `Your payment request for Rs ${Number(request.amount).toFixed(2)} was rejected. ${reviewerNote}`.trim(),
        relatedEntityId: request.id
      });
    } catch (error) {
      console.error(`Payment request #${request.id} committed, but customer notification failed:`, error.message);
    }
  }
  const formatted = formatRequest(request);
  emitToMilkman(milkmanId, 'tracking:payment-request', formatted);
  emitToCustomer(request.customer_id, 'tracking:payment-request', formatted);
  return { request: formatted };
};

const getAdminRequestList = async (filters = {}) => {
  await importLegacyRequests();
  const where = {};
  if (filters.status && filters.status !== 'all') where.status = filters.status;
  if (filters.risk_level && filters.risk_level !== 'all') where.risk_level = filters.risk_level;
  const requests = await PaymentRequest.findAll({ where, order: [['created_at', 'DESC']] });
  return withNames(requests, true);
};

module.exports = {
  isPaymentSourceEnabled,
  getCustomerRequestList,
  createCustomerPaymentRequest,
  createCashPaymentRequest: createCustomerPaymentRequest,
  getMilkmanRequestList,
  reviewPaymentRequest,
  reviewCashPaymentRequest: reviewPaymentRequest,
  getAdminRequestList
};
