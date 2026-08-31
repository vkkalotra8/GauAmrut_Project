const express = require('express');
const router = express.Router();
const {
  saveBatchRecords,
  addRecord,
  getCustomerRecords,
  getRecordsByDate,
  getTodayRecords,
  getMonthSummary,
  updateRecord,
  deleteRecord
} = require('../controllers/milkRecordController');
const { authenticate, authorize, enforceMilkmanAccess, enforceMilkmanCustomerAccess } = require('../middleware/auth');

// All routes require authentication and milkman role
router.use(authenticate, authorize('milkman'));
router.use('/milkmen/:milkman_id', enforceMilkmanAccess('milkman_id'));

/**
 * POST /api/records/milkmen/:milkman_id/batch
 * Add / update daily milk records in batch (atomic transaction)
 */
router.post('/milkmen/:milkman_id/batch', saveBatchRecords);

/**
 * POST /api/records/milkmen/:milkman_id
 * Add new daily milk record
 */
router.post('/milkmen/:milkman_id', addRecord);

router.get('/milkmen/:milkman_id/today', getTodayRecords);

/**
 * GET /api/records/milkmen/:milkman_id/by-date
 * Get records for specific date
 * Query: ?date=YYYY-MM-DD
 */
router.get('/milkmen/:milkman_id/by-date', getRecordsByDate);

/**
 * GET /api/records/milkmen/:milkman_id/customers/:customer_id
 * Get all records for specific customer
 * Query: ?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD (optional)
 */
router.get('/milkmen/:milkman_id/customers/:customer_id', enforceMilkmanCustomerAccess(), getCustomerRecords);

/**
 * GET /api/records/milkmen/:milkman_id/customers/:customer_id/monthly
 * Get monthly summary for customer
 * Query: ?year=2026&month=2 (required)
 */
router.get('/milkmen/:milkman_id/customers/:customer_id/monthly', enforceMilkmanCustomerAccess(), getMonthSummary);

/**
 * PUT /api/records/milkmen/:milkman_id/records/:record_id
 * Update milk record
 */
router.put('/milkmen/:milkman_id/records/:record_id', updateRecord);

/**
 * DELETE /api/records/milkmen/:milkman_id/records/:record_id
 * Delete milk record
 */
router.delete('/milkmen/:milkman_id/records/:record_id', deleteRecord);

module.exports = router;
