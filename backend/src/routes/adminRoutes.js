const express = require('express');
const router = express.Router();
const { authenticate, authorize, authorizeAdminPermission } = require('../middleware/auth');
const adminController = require('../controllers/adminController');
const { ADMIN_PERMISSIONS } = require('../config/adminPermissions');

router.use(authenticate, authorize('admin'));

router.get('/dashboard', authorizeAdminPermission(ADMIN_PERMISSIONS.DASHBOARD_READ), adminController.getDashboard);
router.get('/users', authorizeAdminPermission(ADMIN_PERMISSIONS.USERS_READ), adminController.getUsers);
router.patch('/users/:user_id/lifecycle', authorizeAdminPermission(ADMIN_PERMISSIONS.USERS_MANAGE), adminController.updateUserLifecycle);
router.get('/payments', authorizeAdminPermission(ADMIN_PERMISSIONS.PAYMENTS_READ), adminController.getPayments);
router.get('/operations', authorizeAdminPermission(ADMIN_PERMISSIONS.OPERATIONS_READ), adminController.getOperations);
router.get('/payment-requests', authorizeAdminPermission(ADMIN_PERMISSIONS.PAYMENTS_READ), adminController.getPaymentRequests);
router.get('/products', authorizeAdminPermission(ADMIN_PERMISSIONS.PRODUCTS_READ), adminController.getProducts);
router.patch('/products/:product_id/availability', authorizeAdminPermission(ADMIN_PERMISSIONS.PRODUCTS_MANAGE), adminController.updateProductAvailability);
router.get('/orders', authorizeAdminPermission(ADMIN_PERMISSIONS.PRODUCTS_READ), adminController.getOrders);
router.get('/disputes', authorizeAdminPermission(ADMIN_PERMISSIONS.DISPUTES_READ), adminController.getDisputes);
router.patch('/disputes/:dispute_id', authorizeAdminPermission(ADMIN_PERMISSIONS.DISPUTES_MANAGE), adminController.updateDispute);
router.get('/activity-logs', authorizeAdminPermission(ADMIN_PERMISSIONS.AUDIT_READ), adminController.getActivityLogs);
router.get('/analytics', authorizeAdminPermission(ADMIN_PERMISSIONS.ANALYTICS_READ), adminController.getAnalytics);
router.get('/settings', authorizeAdminPermission(ADMIN_PERMISSIONS.SETTINGS_READ), adminController.getSettings);
router.put('/settings/:section', authorizeAdminPermission(ADMIN_PERMISSIONS.SETTINGS_WRITE), adminController.saveSettingsSection);
router.post('/settings/:section/reset', authorizeAdminPermission(ADMIN_PERMISSIONS.SETTINGS_WRITE), adminController.resetSettingsSection);
router.post('/settings/backup/run', authorizeAdminPermission(ADMIN_PERMISSIONS.BACKUP_RUN), adminController.triggerManualBackup);
router.get('/access-control', authorizeAdminPermission(ADMIN_PERMISSIONS.ACCESS_MANAGE), adminController.getAccessControl);
router.patch('/access-control/:admin_id', authorizeAdminPermission(ADMIN_PERMISSIONS.ACCESS_MANAGE), adminController.updateAccessRole);

module.exports = router;

