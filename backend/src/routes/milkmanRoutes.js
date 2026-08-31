const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  regenerateCode,
  getCustomers,
  saveCustomerRouteOrder,
  addNewCustomer,
  updateCustomerInfo,
  deactivateCustomerAccount,
  reactivateCustomerAccount,
  removeCustomerPermanentlyAccount,
  getDashboardStats,
  getDisputesForMilkman,
  updateDisputeForMilkman
} = require('../controllers/milkmanController');
const { authenticate, authorize, enforceMilkmanAccess, enforceMilkmanCustomerAccess } = require('../middleware/auth');

router.use(authenticate, authorize('milkman'));
router.use('/:id', enforceMilkmanAccess('id'));

// ===========================
// MILKMAN PROFILE ROUTES
// ===========================

/**
 * GET /api/milkmen/:id
 * Get milkman profile (authenticated)
 */
router.get('/:id', getProfile);

/**
 * PUT /api/milkmen/:id
 * Update milkman profile (Business Name, Full Name, Mobile)
 */
router.put('/:id', updateProfile);

/**
 * POST /api/milkmen/:id/regenerate-code
 * Regenerate milkman code
 */
router.post('/:id/regenerate-code', regenerateCode);

/**
 * GET /api/milkmen/:id/dashboard
 * Get milkman dashboard statistics
 */
router.get('/:id/dashboard', getDashboardStats);

/**
 * GET /api/milkmen/:id/disputes
 * Get disputes for this milkman
 */
router.get('/:id/disputes', getDisputesForMilkman);

/**
 * PATCH /api/milkmen/:id/disputes/:dispute_id
 * Update a dispute status/resolution notes
 */
router.patch('/:id/disputes/:dispute_id', updateDisputeForMilkman);

// ===========================
// CUSTOMER MANAGEMENT ROUTES (Under Milkman)
// ===========================

/**
 * GET /api/milkmen/:id/customers
 * Get all customers for this milkman
 * Query params: ?status=active|inactive
 */
router.get('/:id/customers', getCustomers);

/**
 * POST /api/milkmen/:id/customers
 * Add new customer to milkman
 */
router.post('/:id/customers', addNewCustomer);

router.put('/:id/customers/route-order', saveCustomerRouteOrder);

/**
 * PUT /api/milkmen/:id/customers/:customer_id
 * Update customer details
 */
router.put('/:id/customers/:customer_id', enforceMilkmanCustomerAccess(), updateCustomerInfo);

/**
 * DELETE /api/milkmen/:id/customers/:customer_id
 * Deactivate customer (soft delete)
 */
router.delete('/:id/customers/:customer_id', enforceMilkmanCustomerAccess(), deactivateCustomerAccount);

/**
 * PATCH /api/milkmen/:id/customers/:customer_id/reactivate
 * Reactivate inactive customer
 */
router.patch('/:id/customers/:customer_id/reactivate', enforceMilkmanCustomerAccess(), reactivateCustomerAccount);

/**
 * DELETE /api/milkmen/:id/customers/:customer_id/permanent
 * Permanently remove customer from active operations (history-safe soft removal)
 */
router.delete('/:id/customers/:customer_id/permanent', enforceMilkmanCustomerAccess(), removeCustomerPermanentlyAccount);

module.exports = router;
