const express = require('express');
const router = express.Router();
const { authenticate, authorize, customerIsolation } = require('../middleware/auth');
const {
  getDashboardStats,
  getDeliveryRecords,
  getPayments,
  getProducts,
  getOrders,
  createOrder,
  cancelOrder,
  getDisputes,
  createDispute,
  postDisputeReply,
  getProfile,
  updateProfile
} = require('../controllers/customerController');

// All customer routes require authentication and customer role
router.use(authenticate, authorize('customer'));

// Dashboard stats
router.get('/:customer_id/dashboard', customerIsolation, getDashboardStats);

// Delivery records
router.get('/:customer_id/records', customerIsolation, getDeliveryRecords);

// Payments
router.get('/:customer_id/payments', customerIsolation, getPayments);

// Products
router.get('/:customer_id/products', customerIsolation, getProducts);

// Product orders
router.get('/:customer_id/orders', customerIsolation, getOrders);
router.post('/:customer_id/orders', customerIsolation, createOrder);
router.patch('/:customer_id/orders/:order_id/cancel', customerIsolation, cancelOrder);

// Disputes
router.get('/:customer_id/disputes', customerIsolation, getDisputes);
router.post('/:customer_id/disputes', customerIsolation, createDispute);
router.patch('/:customer_id/disputes/:dispute_id/reply', customerIsolation, postDisputeReply);
router.post('/:customer_id/disputes/:dispute_id/reply', customerIsolation, postDisputeReply);

// Profile
router.get('/:customer_id/profile', customerIsolation, getProfile);
router.put('/:customer_id/profile', customerIsolation, updateProfile);

module.exports = router;
