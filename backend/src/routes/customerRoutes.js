const express = require('express');
const router = express.Router();
const { authenticate, authorize, customerIsolation } = require('../middleware/auth');
const {
  getDashboardStats,
  getDeliveryRecords,
  exportRecordsPdf,
  exportRecordsCsv,
  getPayments,
  getCashPaymentRequests,
  submitOnlinePayment,
  submitCashPayment,
  exportPaymentInvoice,
  exportPaymentStatement,
  getProducts,
  getOrders,
  createOrder,
  cancelOrder,
  getDisputes,
  createDispute,
  postDisputeReply,
  getProfile,
  updateProfile,
  getDeliveryAdjustments,
  createDeliveryAdjustment,
  cancelDeliveryAdjustment
} = require('../controllers/customerController');

router.use(authenticate, authorize('customer'));

router.get('/:customer_id/dashboard', customerIsolation, getDashboardStats);
router.get('/:customer_id/records', customerIsolation, getDeliveryRecords);
router.get('/:customer_id/records/export-pdf', customerIsolation, exportRecordsPdf);
router.get('/:customer_id/records/export-csv', customerIsolation, exportRecordsCsv);
router.get('/:customer_id/payments/requests', customerIsolation, getCashPaymentRequests);
router.post('/:customer_id/payments/cash-request', customerIsolation, submitCashPayment);
router.get('/:customer_id/payments', customerIsolation, getPayments);
router.post('/:customer_id/payments/online-pay', customerIsolation, submitOnlinePayment);
router.get('/:customer_id/payments/export-invoice', customerIsolation, exportPaymentInvoice);
router.get('/:customer_id/payments/export-statement', customerIsolation, exportPaymentStatement);
router.get('/:customer_id/products', customerIsolation, getProducts);
router.get('/:customer_id/orders', customerIsolation, getOrders);
router.post('/:customer_id/orders', customerIsolation, createOrder);
router.patch('/:customer_id/orders/:order_id/cancel', customerIsolation, cancelOrder);
router.get('/:customer_id/disputes', customerIsolation, getDisputes);
router.post('/:customer_id/disputes', customerIsolation, createDispute);
router.patch('/:customer_id/disputes/:dispute_id/reply', customerIsolation, postDisputeReply);
router.post('/:customer_id/disputes/:dispute_id/reply', customerIsolation, postDisputeReply);
router.get('/:customer_id/profile', customerIsolation, getProfile);
router.put('/:customer_id/profile', customerIsolation, updateProfile);
router.get('/:customer_id/delivery-adjustments', customerIsolation, getDeliveryAdjustments);
router.post('/:customer_id/delivery-adjustments', customerIsolation, createDeliveryAdjustment);
router.patch('/:customer_id/delivery-adjustments/:adjustment_id/cancel', customerIsolation, cancelDeliveryAdjustment);

module.exports = router;
