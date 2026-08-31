const { Payment, Customer, MilkRecord } = require('../models');
const { PAYMENT_STATUS, ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const sequelize = require('sequelize');

const { Op } = sequelize;

const toNumber = (value) => Number.parseFloat(value || 0);

const formatMonthKey = (value) => {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 7);
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const toMonthStartDate = (value) => {
  const monthKey = formatMonthKey(value);
  if (monthKey) {
    return `${monthKey}-01`;
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
};

const getMonthRange = (value) => {
  const monthKey = formatMonthKey(value) || formatMonthKey(new Date());
  const start = `${monthKey}-01`;
  // calculate last day of month
  const [yStr, mStr] = monthKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${monthKey}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
};

const buildStatus = (paidAmount, totalAmount) => {
  if (paidAmount >= totalAmount && totalAmount > 0) return PAYMENT_STATUS.PAID;
  if (paidAmount > 0) return PAYMENT_STATUS.PARTIAL;
  return PAYMENT_STATUS.PENDING;
};

/** DB enum is cash | online | other — map UPI/card/etc. for customer portal & gateways. */
const normalizePaymentMethodForDb = (method) => {
  const m = String(method || 'online').trim().toLowerCase();
  if (m === 'cash') return 'cash';
  if (m === 'other') return 'other';
  return 'online';
};

const normalizePaymentSource = (source, method) => {
  const value = String(source || method || 'cash').trim().toLowerCase();
  if (value === 'cash') return 'cash';
  if (['upi', 'upi_qr'].includes(value)) return 'upi_qr';
  if (['razorpay', 'card'].includes(value)) return 'razorpay';
  return 'bank_transfer';
};

const paymentIdentifiers = (payment, paymentData = {}, timestamp = new Date()) => {
  const paymentSource = normalizePaymentSource(paymentData.payment_source, paymentData.payment_method);
  const upiReference = String(paymentData.upi_reference_id || '').trim();
  if (paymentSource === 'upi_qr' && !upiReference) {
    throw new Error('UPI reference ID is required for UPI payments');
  }
  if (upiReference.length > 100) throw new Error('UPI reference ID cannot exceed 100 characters');
  const datePart = timestamp.toISOString().slice(0, 10).replace(/-/g, '');
  return {
    payment_source: paymentSource,
    upi_reference_id: paymentSource === 'upi_qr' ? upiReference : null,
    receipt_number: payment.receipt_number || `GA-${datePart}-${String(payment.id).padStart(8, '0')}`
  };
};

const buildSummary = (payments = []) => {
  const totalAmount = payments.reduce((sum, payment) => sum + toNumber(payment.total_amount), 0);
  const paidAmount = payments.reduce((sum, payment) => sum + toNumber(payment.paid_amount), 0);
  return {
    total_amount: Number(totalAmount.toFixed(2)),
    total_paid: Number(paidAmount.toFixed(2)),
    pending_balance: Number(Math.max(0, totalAmount - paidAmount).toFixed(2)),
    months_with_balance: payments.filter((payment) => buildStatus(toNumber(payment.paid_amount), toNumber(payment.total_amount)) !== PAYMENT_STATUS.PAID).length
  };
};

const syncPaymentLedger = async ({ milkmanId = null, customerId = null } = {}) => {
  const recordWhere = {};
  const paymentWhere = {};

  if (milkmanId) {
    recordWhere.milkman_id = milkmanId;
    paymentWhere.milkman_id = milkmanId;
  }

  if (customerId) {
    recordWhere.customer_id = customerId;
    paymentWhere.customer_id = customerId;
  }

  const [records, existingPayments] = await Promise.all([
    MilkRecord.findAll({
      where: recordWhere,
      order: [['record_date', 'ASC'], ['created_at', 'ASC']]
    }),
    Payment.findAll({
      where: paymentWhere,
      order: [['payment_month', 'ASC'], ['created_at', 'ASC']]
    })
  ]);

  const aggregateMap = new Map();
  records.forEach((record) => {
    const monthKey = formatMonthKey(record.record_date);
    if (!monthKey) return;
    const key = `${record.milkman_id}:${record.customer_id}:${monthKey}`;
    const current = aggregateMap.get(key) || {
      milkman_id: record.milkman_id,
      customer_id: record.customer_id,
      monthKey,
      payment_month: `${monthKey}-01`,
      total_amount: 0
    };
    current.total_amount += toNumber(record.total_amount);
    aggregateMap.set(key, current);
  });

  const existingGroupMap = new Map();
  existingPayments.forEach((payment) => {
    const monthKey = formatMonthKey(payment.payment_month);
    if (!monthKey) return;
    const key = `${payment.milkman_id}:${payment.customer_id}:${monthKey}`;
    if (!existingGroupMap.has(key)) {
      existingGroupMap.set(key, []);
    }
    existingGroupMap.get(key).push(payment);
  });

  for (const aggregate of aggregateMap.values()) {
    const key = `${aggregate.milkman_id}:${aggregate.customer_id}:${aggregate.monthKey}`;
    const paymentsForMonth = existingGroupMap.get(key) || [];
    const totalAmount = Number(aggregate.total_amount.toFixed(2));

    if (paymentsForMonth.length > 0) {
      // Keep only one primary payment row, combine any paid amount, and delete duplicates
      const [primaryPayment, ...duplicatePayments] = paymentsForMonth;
      let totalPaidAmount = toNumber(primaryPayment.paid_amount);

      for (const dup of duplicatePayments) {
        totalPaidAmount += toNumber(dup.paid_amount);
        await dup.update({ deleted_at: new Date(), updated_at: new Date() });
      }

      totalPaidAmount = Number(totalPaidAmount.toFixed(2));
      const status = buildStatus(totalPaidAmount, totalAmount);

      await primaryPayment.update({
        payment_month: aggregate.payment_month,
        total_amount: totalAmount,
        paid_amount: totalPaidAmount,
        payment_status: status
      });
    } else {
      await Payment.create({
        milkman_id: aggregate.milkman_id,
        customer_id: aggregate.customer_id,
        payment_month: aggregate.payment_month,
        total_amount: totalAmount,
        paid_amount: 0,
        payment_status: buildStatus(0, totalAmount),
        payment_method: 'cash',
        payment_date: null,
        notes: null
      });
    }
  }

  // Deduplicate and clean any orphan duplicate payments for months with no milk records
  for (const [key, paymentsForMonth] of existingGroupMap.entries()) {
    if (!aggregateMap.has(key)) {
      if (paymentsForMonth.length > 1) {
        const [primaryPayment, ...duplicatePayments] = paymentsForMonth;
        let totalPaid = toNumber(primaryPayment.paid_amount);
        for (const dup of duplicatePayments) {
          totalPaid += toNumber(dup.paid_amount);
          await dup.update({ deleted_at: new Date(), updated_at: new Date() });
        }
        await primaryPayment.update({
          paid_amount: totalPaid,
          total_amount: 0,
          payment_status: buildStatus(totalPaid, 0)
        });
      }
    }
  }
};

const getMilkmanPayments = async (milkmanId, filters = {}) => {
  try {
    await syncPaymentLedger({ milkmanId });

    const where = { milkman_id: milkmanId };

    if (filters.status) {
      where.payment_status = filters.status;
    }

    if (filters.month && filters.year) {
      const { start, end } = getMonthRange(`${filters.year}-${String(filters.month).padStart(2, '0')}`);
      where.payment_month = { [Op.between]: [start, end] };
    }

    const payments = await Payment.findAll({
      where,
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number'],
          required: false
        }
      ],
      order: [['payment_month', 'DESC'], ['created_at', 'DESC']],
      limit: Number(filters.limit) || 100,
      offset: Number(filters.offset) || 0
    });

    return payments;
  } catch (error) {
    throw new Error(`Error fetching payments: ${error.message}`);
  }
};

const getCustomerPayments = async (milkmanId, customerId) => {
  try {
    const customer = await Customer.findOne({
      where: { id: customerId, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    await syncPaymentLedger({ milkmanId, customerId });

    const payments = await Payment.findAll({
      where: {
        milkman_id: milkmanId,
        customer_id: customerId
      },
      order: [['payment_month', 'DESC'], ['created_at', 'DESC']]
    });

    const summary = buildSummary(payments);

    return {
      customer,
      payments,
      summary: {
        total_amount: summary.total_amount,
        paid_amount: summary.total_paid,
        pending_amount: summary.pending_balance,
        total_records: payments.length
      }
    };
  } catch (error) {
    throw new Error(`Error fetching customer payments: ${error.message}`);
  }
};

const recordPayment = async (milkmanId, paymentData) => {
  try {
    const customer = await Customer.findOne({
      where: { id: paymentData.customer_id, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    const paymentMonthDate = toMonthStartDate(paymentData.payment_month);
    const paymentMonthKey = formatMonthKey(paymentMonthDate);

    await syncPaymentLedger({ milkmanId, customerId: paymentData.customer_id });

    const transaction = await Payment.sequelize.transaction();
    const lockName = `payment:${milkmanId}:${paymentData.customer_id}`.slice(0, 64);
    try {
      const [lockRows] = await Payment.sequelize.query('SELECT GET_LOCK(:lockName, 10) AS acquired', { replacements: { lockName }, transaction });
      if (Number(lockRows?.[0]?.acquired) !== 1) throw new Error('This customer ledger is being updated. Please retry.');
      await Customer.findOne({
        where: { id: paymentData.customer_id, milkman_id: milkmanId },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

    const { start, end } = getMonthRange(paymentMonthDate);
    let payment = await Payment.findOne({
      where: {
        milkman_id: milkmanId,
        customer_id: paymentData.customer_id,
        payment_month: {
          [Op.between]: [start, end]
        }
      },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!payment) {
      payment = await Payment.create({
        milkman_id: milkmanId,
        customer_id: paymentData.customer_id,
        payment_month: paymentMonthDate,
        total_amount: 0,
        paid_amount: 0,
        payment_status: PAYMENT_STATUS.PENDING,
        payment_method: paymentData.payment_method || 'cash',
        payment_date: null,
        notes: null
      }, { transaction });
    }

    const paidIncrement = toNumber(paymentData.paid_amount);
    if (paidIncrement <= 0) {
      throw new Error('Valid paid amount is required');
    }

    const nextPaidAmount = Number((toNumber(payment.paid_amount) + paidIncrement).toFixed(2));
    const totalAmount = Number(toNumber(payment.total_amount).toFixed(2));
    if (totalAmount > 0 && nextPaidAmount > totalAmount) {
      throw new Error(`Payment amount exceeds total due for ${paymentMonthKey}`);
    }

    const nextStatus = buildStatus(nextPaidAmount, totalAmount);
    const identifiers = paymentIdentifiers(payment, paymentData);
    await payment.update({
      payment_method: paymentData.payment_method || payment.payment_method || 'cash',
      payment_date: new Date(),
      notes: paymentData.notes || payment.notes || null,
      paid_amount: nextPaidAmount,
      payment_status: nextStatus,
      ...identifiers
    }, { transaction });

    await Payment.sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction });
    await transaction.commit();

    return payment;
    } catch (error) {
      if (!transaction.finished) {
        await Payment.sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction }).catch(() => undefined);
        await transaction.rollback();
      }
      throw error;
    }
  } catch (error) {
    throw new Error(`Error recording payment: ${error.message}`);
  }
};

const applyPaymentAcrossLedger = async (milkmanId, customerId, paymentData = {}, options = {}) => {
  const externalTransaction = options.transaction || null;
  let transaction = externalTransaction;
  let lockAcquired = false;
  try {
    const customer = await Customer.findOne({
      where: { id: customerId, milkman_id: milkmanId },
      transaction: externalTransaction || undefined
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    if (!options.skipSync) {
      await syncPaymentLedger({ milkmanId, customerId });
    }

    if (!transaction) {
      transaction = await Payment.sequelize.transaction();
    }
    const lockName = `payment:${milkmanId}:${customerId}`.slice(0, 64);
    const [lockRows] = await Payment.sequelize.query('SELECT GET_LOCK(:lockName, 10) AS acquired', { replacements: { lockName }, transaction });
    if (Number(lockRows?.[0]?.acquired) !== 1) {
      throw new Error('This customer ledger is being updated. Please retry.');
    }
    lockAcquired = true;
    try {
      await Customer.findOne({ where: { id: customerId, milkman_id: milkmanId }, transaction, lock: transaction.LOCK.UPDATE });

    const outstandingPayments = await Payment.findAll({
      where: {
        milkman_id: milkmanId,
        customer_id: customerId
      },
      order: [['payment_month', 'ASC'], ['created_at', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    const payablePayments = outstandingPayments.filter((payment) => {
      const total = toNumber(payment.total_amount);
      const paid = toNumber(payment.paid_amount);
      return total > paid;
    });

    const totalOutstanding = payablePayments.reduce((sum, payment) => {
      const total = toNumber(payment.total_amount);
      const paid = toNumber(payment.paid_amount);
      return sum + Math.max(0, total - paid);
    }, 0);

    if (!payablePayments.length || totalOutstanding <= 0) {
      throw new Error('No pending balance found for payment');
    }

    const requestedAmount = Number.parseFloat(paymentData.amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      throw new Error('Valid payment amount is required');
    }

    const amountToApply = Math.min(requestedAmount, totalOutstanding);
    const paymentTimestamp = paymentData.payment_date ? new Date(paymentData.payment_date) : new Date();
    const paymentMethodRaw = String(paymentData.payment_method || 'online').trim().toLowerCase() || 'online';
    const paymentMethod = normalizePaymentMethodForDb(paymentMethodRaw);
    const noteText = String(paymentData.notes || '').trim();
      let remainingAmount = amountToApply;
      const updatedPayments = [];

      for (const payment of payablePayments) {
        if (remainingAmount <= 0) break;

        const totalAmount = toNumber(payment.total_amount);
        const paidAmount = toNumber(payment.paid_amount);
        const dueAmount = Math.max(0, totalAmount - paidAmount);
        const appliedAmount = Math.min(dueAmount, remainingAmount);
        const nextPaidAmount = Number((paidAmount + appliedAmount).toFixed(2));
        const nextStatus = buildStatus(nextPaidAmount, totalAmount);
        const identifiers = paymentIdentifiers(payment, paymentData, paymentTimestamp);
        const nextNotes = noteText
          ? payment.notes
            ? `${payment.notes}\n${noteText}`
            : noteText
          : payment.notes;

        await payment.update(
          {
            paid_amount: nextPaidAmount,
            payment_status: nextStatus,
            payment_method: paymentMethod,
            payment_date: paymentTimestamp,
            notes: nextNotes ? nextNotes.slice(0, 255) : null,
            ...identifiers
          },
          { transaction }
        );

        updatedPayments.push({
          id: payment.id,
          customer_id: payment.customer_id,
          milkman_id: payment.milkman_id,
          paid_amount: nextPaidAmount,
          total_amount: totalAmount,
          payment_status: nextStatus,
          receipt_number: identifiers.receipt_number,
          payment_source: identifiers.payment_source,
          upi_reference_id: identifiers.upi_reference_id
        });

        remainingAmount -= appliedAmount;
      }

      await Payment.sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction });
      lockAcquired = false;
      if (!externalTransaction) {
        await transaction.commit();
      }

      const payments = await Payment.findAll({
        where: {
          milkman_id: milkmanId,
          customer_id: customerId
        },
        order: [['payment_month', 'DESC'], ['payment_date', 'DESC'], ['created_at', 'DESC']],
        transaction: externalTransaction || undefined
      });

      const summary = buildSummary(payments);

      return {
        customer,
        payments,
        summary,
        payment_result: {
          amount_paid: Number(amountToApply.toFixed(2)),
          payment_method: paymentMethod,
          payment_channel: paymentMethodRaw,
          payments_updated: updatedPayments.length,
          remaining_balance: summary.pending_balance
        },
        updated_payments: updatedPayments
      };
    } catch (error) {
      if (lockAcquired && !transaction.finished) {
        await Payment.sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction }).catch(() => undefined);
        lockAcquired = false;
      }
      if (!externalTransaction && !transaction.finished) {
        await transaction.rollback();
      }
      throw error;
    }
  } catch (error) {
    throw new Error(`Error applying payment: ${error.message}`);
  }
};

const updatePayment = async (milkmanId, paymentId, updateData) => {
  try {
    const payment = await Payment.findOne({
      where: { id: paymentId, milkman_id: milkmanId }
    });

    if (!payment) {
      throw new Error(ERROR_MESSAGES.PAYMENT_NOT_FOUND);
    }

    const updates = {};
    ['paid_amount', 'payment_method', 'payment_source', 'upi_reference_id', 'notes', 'payment_status', 'payment_date'].forEach((field) => {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field];
      }
    });

    if (updates.paid_amount !== undefined) {
      const paidAmount = toNumber(updates.paid_amount);
      const totalAmount = toNumber(payment.total_amount);
      if (paidAmount < 0) {
        throw new Error('Paid amount cannot be negative');
      }
      if (totalAmount > 0 && paidAmount > totalAmount) {
        throw new Error('Paid amount exceeds total due');
      }
      updates.payment_status = buildStatus(paidAmount, totalAmount);
      if (paidAmount > 0) Object.assign(updates, paymentIdentifiers(payment, { ...payment.toJSON(), ...updates }));
    }

    await payment.update(updates);
    return payment;
  } catch (error) {
    throw new Error(`Error updating payment: ${error.message}`);
  }
};

const deletePayment = async (milkmanId, paymentId) => {
  try {
    const payment = await Payment.findOne({
      where: { id: paymentId, milkman_id: milkmanId }
    });

    if (!payment) {
      throw new Error(ERROR_MESSAGES.PAYMENT_NOT_FOUND);
    }

    await payment.update({ deleted_at: new Date(), updated_at: new Date() });
    return { message: SUCCESS_MESSAGES.PAYMENT_DELETED };
  } catch (error) {
    throw new Error(`Error deleting payment: ${error.message}`);
  }
};

const getPaymentSummary = async (milkmanId, month = null, year = null) => {
  try {
    await syncPaymentLedger({ milkmanId });

    const where = { milkman_id: milkmanId };

    if (month && year) {
      const { start, end } = getMonthRange(`${year}-${String(month).padStart(2, '0')}`);
      where.payment_month = { [Op.between]: [start, end] };
    }

    const payments = await Payment.findAll({ where });

    const totalDue = payments.reduce((sum, p) => sum + toNumber(p.total_amount), 0);
    const totalPaid = payments.reduce((sum, p) => sum + toNumber(p.paid_amount), 0);
    const pendingAmount = totalDue - totalPaid;

    const statusBreakdown = {
      [PAYMENT_STATUS.PAID]: 0,
      [PAYMENT_STATUS.PARTIAL]: 0,
      [PAYMENT_STATUS.PENDING]: 0
    };

    payments.forEach((payment) => {
      statusBreakdown[payment.payment_status]++;
    });

    return {
      total_customers: new Set(payments.map((p) => p.customer_id)).size,
      total_amount_due: Number(totalDue.toFixed(2)),
      total_amount_paid: Number(totalPaid.toFixed(2)),
      pending_amount: Number(pendingAmount.toFixed(2)),
      payment_percentage: totalDue > 0 ? Number(((totalPaid / totalDue) * 100).toFixed(2)) : 0,
      total_payments: payments.length,
      status_breakdown: statusBreakdown
    };
  } catch (error) {
    throw new Error(`Error calculating payment summary: ${error.message}`);
  }
};

const getOutstandingPayments = async (milkmanId, month = null, year = null) => {
  try {
    await syncPaymentLedger({ milkmanId });

    const now = new Date();
    const targetMonth = month || now.getMonth() + 1;
    const targetYear = year || now.getFullYear();
    const { start, end } = getMonthRange(`${targetYear}-${String(targetMonth).padStart(2, '0')}`);

    const payments = await Payment.findAll({
      where: {
        milkman_id: milkmanId,
        payment_status: {
          [Op.in]: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.PARTIAL]
        },
        payment_month: {
          [Op.between]: [start, end]
        }
      },
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number'],
          required: false
        }
      ],
      order: [['payment_month', 'DESC'], ['created_at', 'DESC']]
    });

    const totalOutstanding = payments.reduce((sum, p) => sum + Math.max(0, toNumber(p.total_amount) - toNumber(p.paid_amount)), 0);

    return {
      month: `${targetYear}-${String(targetMonth).padStart(2, '0')}`,
      total_outstanding: Number(totalOutstanding.toFixed(2)),
      count: payments.length,
      payments
    };
  } catch (error) {
    throw new Error(`Error fetching outstanding payments: ${error.message}`);
  }
};

module.exports = {
  syncPaymentLedger,
  getMilkmanPayments,
  getCustomerPayments,
  recordPayment,
  applyPaymentAcrossLedger,
  updatePayment,
  deletePayment,
  getPaymentSummary,
  getOutstandingPayments
};
