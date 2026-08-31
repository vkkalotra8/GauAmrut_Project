/**
 * Payment Controller
 * HTTP handlers for payment operations
 */

const paymentService = require('../services/paymentService');
const { getMilkmanRequestList, reviewPaymentRequest: reviewPaymentRequestService } = require('../services/paymentRequestService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES, NOTIFICATION_TYPES } = require('../config/constants');
const { Customer } = require('../models');
const { createNotification } = require('../services/notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');
const { executeIdempotent } = require('../services/idempotencyService');
const { queuePaymentAlert } = require('../services/whatsAppAlertService');

/**
 * Get all payments for a milkman
 */
const getPayments = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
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

    const payments = await paymentService.getMilkmanPayments(parseInt(milkman_id, 10), filters);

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

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await paymentService.getCustomerPayments(
      parseInt(milkman_id, 10),
      parseInt(customer_id, 10)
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
    const { customer_id, payment_month, paid_amount, payment_method, payment_source, upi_reference_id, notes } = req.body;

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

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
      customer_id: parseInt(customer_id, 10),
      payment_month,
      paid_amount: parseFloat(paid_amount),
      payment_method: payment_method || 'cash',
      payment_source,
      upi_reference_id,
      notes
    };

    const execution = await executeIdempotent({
      scope: `payment:${milkman_id}`,
      key: req.get('Idempotency-Key') || req.body.idempotency_key,
      payload: paymentData,
      operation: async () => {
        const value = await paymentService.recordPayment(parseInt(milkman_id, 10), paymentData);
        return { status: 201, body: { success: true, message: SUCCESS_MESSAGES.PAYMENT_RECORDED, data: value.toJSON ? value.toJSON() : value } };
      }
    });

    res.setHeader('Idempotency-Replayed', execution.replayed ? 'true' : 'false');
    res.status(execution.status).json(execution.body);
    const payment = execution.body.data;

    if (execution.replayed) {
      const replayCustomer = await Customer.findByPk(payment.customer_id).catch(() => null);
      if (replayCustomer) {
        await queuePaymentAlert({ customer: replayCustomer, payment, amountPaid: paymentData.paid_amount, requestKey: req.get('Idempotency-Key') || req.body.idempotency_key })
          .catch((error) => console.error('Payment alert recovery failed:', error.message));
      }
      return;
    }

    try {
    const customer = await Customer.findByPk(payment.customer_id);
    if (customer) {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.PAYMENT_CONFIRMED,
        title: 'Payment recorded',
        message: `A payment of Rs ${payment.paid_amount} was recorded for your account.`,
        relatedEntityId: payment.id
      });

      emitToCustomer(customer.id, 'tracking:payment', {
        payment_id: payment.id,
        customer_id: customer.id,
        milkman_id: parseInt(milkman_id, 10),
        paid_amount: payment.paid_amount,
        total_amount: payment.total_amount,
        payment_status: payment.payment_status
      });
      await queuePaymentAlert({
        customer,
        payment,
        amountPaid: paymentData.paid_amount,
        requestKey: req.get('Idempotency-Key') || req.body.idempotency_key
      });
    }

    emitToMilkman(parseInt(milkman_id, 10), 'tracking:payment', {
      payment_id: payment.id,
      customer_id: payment.customer_id,
      milkman_id: parseInt(milkman_id, 10),
      paid_amount: payment.paid_amount,
      total_amount: payment.total_amount,
      payment_status: payment.payment_status
    });
    } catch (notificationError) {
      console.error('Payment notification failed:', notificationError.message);
    }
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
    const { paid_amount, payment_method, payment_source, upi_reference_id, notes, payment_status } = req.body;

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const updateData = {
      paid_amount,
      payment_method,
      payment_source,
      upi_reference_id,
      notes,
      payment_status
    };

    const payment = await paymentService.updatePayment(
      parseInt(milkman_id, 10),
      parseInt(payment_id, 10),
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
        milkman_id: parseInt(milkman_id, 10),
        paid_amount: payment.paid_amount,
        total_amount: payment.total_amount,
        payment_status: payment.payment_status
      });
    }

    emitToMilkman(parseInt(milkman_id, 10), 'tracking:payment', {
      payment_id: payment.id,
      customer_id: payment.customer_id,
      milkman_id: parseInt(milkman_id, 10),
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

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await paymentService.deletePayment(
      parseInt(milkman_id, 10),
      parseInt(payment_id, 10)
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

const getCashPaymentRequests = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const requests = await getMilkmanRequestList(parseInt(milkman_id, 10), req.query || {});

    res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

const reviewPaymentRequest = async (req, res) => {
  try {
    const { milkman_id, request_id } = req.params;

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await reviewPaymentRequestService(parseInt(milkman_id, 10), parseInt(request_id, 10), req.body || {});

    res.json({
      success: true,
      message: result.request.status === 'approved' ? 'Payment verified and posted to the ledger' : 'Payment request rejected successfully',
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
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

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const summary = await paymentService.getPaymentSummary(
      parseInt(milkman_id, 10),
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

    if (req.user.milkman_id !== parseInt(milkman_id, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const outstanding = await paymentService.getOutstandingPayments(
      parseInt(milkman_id, 10),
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
  getCashPaymentRequests,
  reviewPaymentRequest,
  getPaymentSummary,
  getOutstandingPayments
};
