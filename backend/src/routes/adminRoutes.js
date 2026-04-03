const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const adminController = require('../controllers/adminController');

router.use(authenticate, authorize('admin'));

router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.getUsers);
router.get('/payments', adminController.getPayments);
router.get('/products', adminController.getProducts);
router.get('/disputes', adminController.getDisputes);
router.get('/activity-logs', adminController.getActivityLogs);
router.get('/analytics', adminController.getAnalytics);

module.exports = router;
