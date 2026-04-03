/**
 * Payment Service
 * Business logic for payment management
 */

const { Payment, Customer, Milkman, MilkRecord } = require('../models');
const { PAYMENT_STATUS, ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const sequelize = require('sequelize');

/**
 * Get all payments for a milkman
 */
const getMilkmanPayments = async (milkmanId, filters = {}) => {
  try {
    const where = { milkman_id: milkmanId };

    if (filters.status) {
      where.payment_status = filters.status;
    }

    if (filters.month && filters.year) {
      const startDate = new Date(filters.year, filters.month - 1, 1);
      const endDate = new Date(filters.year, filters.month, 0);
      where.created_at = {
        [sequelize.Op.between]: [startDate, endDate]
      };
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
      order: [['created_at', 'DESC']],
      limit: filters.limit || 100,
      offset: filters.offset || 0
    });

    return payments;
  } catch (error) {
    throw new Error(`Error fetching payments: ${error.message}`);
  }
};

/**
 * Get payments for a specific customer
 */
const getCustomerPayments = async (milkmanId, customerId) => {
  try {
    const customer = await Customer.findOne({
      where: { id: customerId, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    const payments = await Payment.findAll({
      where: {
        milkman_id: milkmanId,
        customer_id: customerId
      },
      order: [['created_at', 'DESC']]
    });

    // Calculate totals
    const totalAmount = payments.reduce((sum, p) => sum + parseFloat(p.total_amount || 0), 0);
    const paidAmount = payments.reduce((sum, p) => sum + parseFloat(p.paid_amount || 0), 0);
    const pendingAmount = totalAmount - paidAmount;

    return {
      customer,
      payments,
      summary: {
        total_amount: parseFloat(totalAmount.toFixed(2)),
        paid_amount: parseFloat(paidAmount.toFixed(2)),
        pending_amount: parseFloat(pendingAmount.toFixed(2)),
        total_records: payments.length
      }
    };
  } catch (error) {
    throw new Error(`Error fetching customer payments: ${error.message}`);
  }
};

/**
 * Record a new payment
 */
const recordPayment = async (milkmanId, paymentData) => {
  try {
    // Verify customer belongs to this milkman
    const customer = await Customer.findOne({
      where: { id: paymentData.customer_id, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    // Calculate payment month if not provided
    let paymentMonth = paymentData.payment_month;
    if (!paymentMonth) {
      const now = new Date();
      paymentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }

    // Get total amount due for this customer in the month
    const startDate = new Date(`${paymentMonth}-01`);
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);

    const milkRecords = await MilkRecord.findAll({
      where: {
        customer_id: paymentData.customer_id,
        record_date: {
          [sequelize.Op.between]: [startDate, endDate]
        }
      }
    });

    const totalDue = milkRecords.reduce((sum, record) => {
      return sum + (parseFloat(record.total_amount) || 0);
    }, 0);

    // Validate payment amount
    const paidAmount = parseFloat(paymentData.paid_amount) || 0;
    if (paidAmount > totalDue) {
      throw new Error(`Payment amount (₹${paidAmount}) exceeds total due (₹${totalDue})`);
    }

    // Determine payment status
    let paymentStatus = PAYMENT_STATUS.PENDING;
    if (paidAmount > 0) {
      if (paidAmount >= totalDue) {
        paymentStatus = PAYMENT_STATUS.PAID;
      } else {
        paymentStatus = PAYMENT_STATUS.PARTIAL;
      }
    }

    const payment = await Payment.create({
      milkman_id: milkmanId,
      customer_id: paymentData.customer_id,
      payment_month: paymentMonth,
      total_amount: parseFloat(totalDue.toFixed(2)),
      paid_amount: parseFloat(paidAmount.toFixed(2)),
      payment_status: paymentStatus,
      payment_method: paymentData.payment_method || 'cash',
      notes: paymentData.notes || null
    });

    return payment;
  } catch (error) {
    throw new Error(`Error recording payment: ${error.message}`);
  }
};

/**
 * Update payment record
 */
const updatePayment = async (milkmanId, paymentId, updateData) => {
  try {
    const payment = await Payment.findOne({
      where: { id: paymentId, milkman_id: milkmanId }
    });

    if (!payment) {
      throw new Error(ERROR_MESSAGES.PAYMENT_NOT_FOUND);
    }

    // Update whitelist fields only
    const allowedFields = ['paid_amount', 'payment_method', 'notes', 'payment_status'];
    const updates = {};

    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field];
      }
    });

    // If paid_amount changed, recalculate status
    if (updates.paid_amount !== undefined) {
      const paidAmount = parseFloat(updates.paid_amount) || 0;
      const totalAmount = parseFloat(payment.total_amount) || 0;

      if (paidAmount >= totalAmount) {
        updates.payment_status = PAYMENT_STATUS.PAID;
      } else if (paidAmount > 0) {
        updates.payment_status = PAYMENT_STATUS.PARTIAL;
      } else {
        updates.payment_status = PAYMENT_STATUS.PENDING;
      }
    }

    await payment.update(updates);
    return payment;
  } catch (error) {
    throw new Error(`Error updating payment: ${error.message}`);
  }
};

/**
 * Delete payment record
 */
const deletePayment = async (milkmanId, paymentId) => {
  try {
    const payment = await Payment.findOne({
      where: { id: paymentId, milkman_id: milkmanId }
    });

    if (!payment) {
      throw new Error(ERROR_MESSAGES.PAYMENT_NOT_FOUND);
    }

    await payment.destroy();
    return { message: SUCCESS_MESSAGES.PAYMENT_DELETED };
  } catch (error) {
    throw new Error(`Error deleting payment: ${error.message}`);
  }
};

/**
 * Get payment summary for milkman
 */
const getPaymentSummary = async (milkmanId, month = null, year = null) => {
  try {
    const where = { milkman_id: milkmanId };

    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      where.created_at = {
        [sequelize.Op.between]: [startDate, endDate]
      };
    }

    const payments = await Payment.findAll({ where });

    // Calculate summary metrics
    const totalDue = payments.reduce((sum, p) => sum + parseFloat(p.total_amount || 0), 0);
    const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.paid_amount || 0), 0);
    const pendingAmount = totalDue - totalPaid;

    const statusBreakdown = {
      [PAYMENT_STATUS.PAID]: 0,
      [PAYMENT_STATUS.PARTIAL]: 0,
      [PAYMENT_STATUS.PENDING]: 0
    };

    payments.forEach(payment => {
      statusBreakdown[payment.payment_status]++;
    });

    return {
      total_customers: new Set(payments.map(p => p.customer_id)).size,
      total_amount_due: parseFloat(totalDue.toFixed(2)),
      total_amount_paid: parseFloat(totalPaid.toFixed(2)),
      pending_amount: parseFloat(pendingAmount.toFixed(2)),
      payment_percentage: totalDue > 0 ? parseFloat(((totalPaid / totalDue) * 100).toFixed(2)) : 0,
      total_payments: payments.length,
      status_breakdown: statusBreakdown
    };
  } catch (error) {
    throw new Error(`Error calculating payment summary: ${error.message}`);
  }
};

/**
 * Get outstanding payments for a month
 */
const getOutstandingPayments = async (milkmanId, month = null, year = null) => {
  try {
    const now = new Date();
    const targetMonth = month || now.getMonth() + 1;
    const targetYear = year || now.getFullYear();

    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0);

    const payments = await Payment.findAll({
      where: {
        milkman_id: milkmanId,
        payment_status: {
          [sequelize.Op.in]: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.PARTIAL]
        },
        created_at: {
          [sequelize.Op.between]: [startDate, endDate]
        }
      },
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number'],
          required: false
        }
      ],
      order: [['created_at', 'DESC']]
    });

    const totalOutstanding = payments.reduce((sum, p) => {
      return sum + (parseFloat(p.total_amount) - parseFloat(p.paid_amount));
    }, 0);

    return {
      month: `${targetYear}-${String(targetMonth).padStart(2, '0')}`,
      total_outstanding: parseFloat(totalOutstanding.toFixed(2)),
      count: payments.length,
      payments
    };
  } catch (error) {
    throw new Error(`Error fetching outstanding payments: ${error.message}`);
  }
};

module.exports = {
  getMilkmanPayments,
  getCustomerPayments,
  recordPayment,
  updatePayment,
  deletePayment,
  getPaymentSummary,
  getOutstandingPayments
};
