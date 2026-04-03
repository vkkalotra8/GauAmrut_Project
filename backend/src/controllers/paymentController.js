/**
 * Payment Controller
 * HTTP handlers for payment operations
 */

const paymentService = require('../services/paymentService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES, NOTIFICATION_TYPES } = require('../config/constants');
const { Customer } = require('../models');
const { createNotification } = require('../services/notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');

/**
 * Get all payments for a milkman
 */
const getPayments = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const filters = {
      status: req.query.status,
      month: req.query.month,
      year: req.query.year,
      limit: req.query.limit,
      offset: req.query.offset
    };

    const payments = await paymentService.getMilkmanPayments(parseInt(milkman_id), filters);

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PAYMENTS_FETCHED,
      data: payments
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get payments for a specific customer
 */
const getCustomerPayments = async (req, res) => {
  try {
    const { milkman_id, customer_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await paymentService.getCustomerPayments(
      parseInt(milkman_id),
      parseInt(customer_id)
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PAYMENTS_FETCHED,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Record a new payment
 */
const recordPayment = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { customer_id, payment_month, paid_amount, payment_method, notes } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    // Validation
    if (!customer_id) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID is required'
      });
    }

    if (paid_amount === undefined || paid_amount < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid paid amount is required'
      });
    }

    const paymentData = {
      customer_id: parseInt(customer_id),
      payment_month,
      paid_amount: parseFloat(paid_amount),
      payment_method: payment_method || 'cash',
      notes
    };

    const payment = await paymentService.recordPayment(
      parseInt(milkman_id),
      paymentData
    );

    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.PAYMENT_RECORDED,
      data: payment
    });

    const customer = await Customer.findByPk(payment.customer_id);
    if (customer) {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.PAYMENT_CONFIRMED,
        title: 'Payment recorded',
        message: `A payment of ₹${payment.paid_amount} was recorded for your account.`,
        relatedEntityId: payment.id
      });

      emitToCustomer(customer.id, 'tracking:payment', {
        payment_id: payment.id,
        customer_id: customer.id,
        milkman_id: parseInt(milkman_id),
        paid_amount: payment.paid_amount,
        total_amount: payment.total_amount,
        payment_status: payment.payment_status
      });
    }

    emitToMilkman(parseInt(milkman_id), 'tracking:payment', {
      payment_id: payment.id,
      customer_id: payment.customer_id,
      milkman_id: parseInt(milkman_id),
      paid_amount: payment.paid_amount,
      total_amount: payment.total_amount,
      payment_status: payment.payment_status
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Update payment
 */
const updatePayment = async (req, res) => {
  try {
    const { milkman_id, payment_id } = req.params;
    const { paid_amount, payment_method, notes, payment_status } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const updateData = {
      paid_amount,
      payment_method,
      notes,
      payment_status
    };

    const payment = await paymentService.updatePayment(
      parseInt(milkman_id),
      parseInt(payment_id),
      updateData
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PAYMENT_UPDATED,
      data: payment
    });

    const customer = await Customer.findByPk(payment.customer_id);
    if (customer) {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.PAYMENT_CONFIRMED,
        title: 'Payment updated',
        message: `Your payment status was updated to ${payment.payment_status}.`,
        relatedEntityId: payment.id
      });

      emitToCustomer(customer.id, 'tracking:payment', {
        payment_id: payment.id,
        customer_id: customer.id,
        milkman_id: parseInt(milkman_id),
        paid_amount: payment.paid_amount,
        total_amount: payment.total_amount,
        payment_status: payment.payment_status
      });
    }

    emitToMilkman(parseInt(milkman_id), 'tracking:payment', {
      payment_id: payment.id,
      customer_id: payment.customer_id,
      milkman_id: parseInt(milkman_id),
      paid_amount: payment.paid_amount,
      total_amount: payment.total_amount,
      payment_status: payment.payment_status
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Delete payment
 */
const deletePayment = async (req, res) => {
  try {
    const { milkman_id, payment_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await paymentService.deletePayment(
      parseInt(milkman_id),
      parseInt(payment_id)
    );

    res.json({
      success: true,
      message: result.message,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get payment summary
 */
const getPaymentSummary = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const summary = await paymentService.getPaymentSummary(
      parseInt(milkman_id),
      req.query.month,
      req.query.year
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.SUMMARY_GENERATED,
      data: summary
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get outstanding payments
 */
const getOutstandingPayments = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const outstanding = await paymentService.getOutstandingPayments(
      parseInt(milkman_id),
      req.query.month,
      req.query.year
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.OUTSTANDING_FETCHED,
      data: outstanding
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getPayments,
  getCustomerPayments,
  recordPayment,
  updatePayment,
  deletePayment,
  getPaymentSummary,
  getOutstandingPayments
};
