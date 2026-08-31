/**
 * Report Routes
 * Endpoints for generating and exporting reports
 * Multi-Tenant Safe Version
 */

const express = require('express');
const router = express.Router();
const { authenticate, authorize, enforceMilkmanAccess, enforceMilkmanCustomerAccess } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

/**
 * All report endpoints require:
 * 1. Authentication
 * 2. Milkman role authorization
 */
router.use(authenticate, authorize('milkman'));
router.use('/milkmen/:milkman_id', enforceMilkmanAccess('milkman_id'));

/**
 * GET /api/reports/milkmen/:milkman_id/summary
 * Generate monthly summary report for all customers
 * Query: ?month=1-12&year=2024
 */
router.get('/milkmen/:milkman_id/summary', reportController.getMonthlySummaryReport);

/**
 * GET /api/reports/milkmen/:milkman_id/customers/:customer_id
 * Generate monthly report for a specific customer
 * Query: ?month=1-12&year=2024
 */
router.get('/milkmen/:milkman_id/customers/:customer_id', enforceMilkmanCustomerAccess(), reportController.getCustomerMonthlyReport);

/**
 * GET /api/reports/milkmen/:milkman_id/all-customers
 * Generate reports for all active customers
 * Query: ?month=1-12&year=2024
 */
router.get('/milkmen/:milkman_id/all-customers', reportController.getAllCustomerReports);

/**
 * GET /api/reports/milkmen/:milkman_id/payment-history/:customer_id
 * Generate payment history report for a customer
 * Query: ?limit=12 (number of months)
 */
router.get('/milkmen/:milkman_id/payment-history/:customer_id', enforceMilkmanCustomerAccess(), reportController.getPaymentHistoryReport);

/**
 * GET /api/reports/milkmen/:milkman_id/product-sales
 * Generate product sales analytics report
 * Query: ?month=1-12&year=2024
 */
router.get('/milkmen/:milkman_id/product-sales', reportController.getProductSalesReport);

/**
 * GET /api/reports/milkmen/:milkman_id/available
 * Get list of available reports for a given month/year
 * Query: ?month=1-12&year=2024
 */
router.get('/milkmen/:milkman_id/available', reportController.getAvailableReports);

/**
 * GET /api/reports/milkmen/:milkman_id/export-pdf
 * Export report as PDF
 * Query: ?report_type=<type>&month=1-12&year=2024&customer_id=<id (optional)>
 * Supported report_type:
 *  - monthly_summary
 *  - customer_monthly
 *  - payment_history
 *  - product_sales
 */
router.get('/milkmen/:milkman_id/export-pdf', reportController.exportReportPDF);

/**
 * GET /api/reports/milkmen/:milkman_id/export-csv
 * Export report data as CSV
 * Query: ?report_type=<type>&month=1-12&year=2024&customer_id=<id (optional)>
 */
router.get('/milkmen/:milkman_id/export-csv', reportController.exportReportCSV);

module.exports = router;
