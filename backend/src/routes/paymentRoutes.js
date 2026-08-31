/**
 * Payment Routes
 * API endpoints for payment management
 */

const express = require('express');
const router = express.Router();
const { authenticate, authorize, enforceMilkmanAccess, enforceMilkmanCustomerAccess } = require('../middleware/auth');
const paymentController = require('../controllers/paymentController');

// All payment routes require authentication and milkman role
router.use(authenticate, authorize('milkman'));
router.use('/milkmen/:milkman_id', enforceMilkmanAccess('milkman_id'));

/**
 * GET /api/payments/milkmen/:milkman_id
 * Get all payments for a milkman
 * Query params: status, month, year, limit, offset
 */
router.get('/milkmen/:milkman_id', paymentController.getPayments);

/**
 * GET /api/payments/milkmen/:milkman_id/customers/:customer_id
 * Get payments for a specific customer
 */
router.get('/milkmen/:milkman_id/customers/:customer_id', enforceMilkmanCustomerAccess(), paymentController.getCustomerPayments);

/**
 * POST /api/payments/milkmen/:milkman_id
 * Record a new payment
 * Body: { customer_id, paid_amount, payment_month?, payment_method?, notes? }
 */
router.post('/milkmen/:milkman_id', paymentController.recordPayment);
router.get('/milkmen/:milkman_id/requests', paymentController.getCashPaymentRequests);
router.patch('/milkmen/:milkman_id/requests/:request_id', paymentController.reviewPaymentRequest);

/**
 * PUT /api/payments/milkmen/:milkman_id/:payment_id
 * Update payment record
 * Body: { paid_amount?, payment_method?, notes?, payment_status? }
 */
router.put('/milkmen/:milkman_id/:payment_id', paymentController.updatePayment);

/**
 * DELETE /api/payments/milkmen/:milkman_id/:payment_id
 * Delete payment record
 */
router.delete('/milkmen/:milkman_id/:payment_id', paymentController.deletePayment);

/**
 * GET /api/payments/milkmen/:milkman_id/summary
 * Get payment summary for milkman
 * Query params: month, year
 */
router.get('/milkmen/:milkman_id/summary', paymentController.getPaymentSummary);

/**
 * GET /api/payments/milkmen/:milkman_id/outstanding
 * Get outstanding payments
 * Query params: month, year
 */
router.get('/milkmen/:milkman_id/outstanding', paymentController.getOutstandingPayments);

module.exports = router;

