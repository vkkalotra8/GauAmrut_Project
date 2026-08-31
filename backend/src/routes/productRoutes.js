/**
 * Product Routes
 * API endpoints for product and product order management
 */

const express = require('express');
const router = express.Router();
const { authenticate, authorize, enforceMilkmanAccess, enforceMilkmanCustomerAccess } = require('../middleware/auth');
const productController = require('../controllers/productController');

// All product routes require authentication and milkman role
router.use(authenticate, authorize('milkman'));
router.use('/milkmen/:milkman_id', enforceMilkmanAccess('milkman_id'));

/**
 * Products Management
 */

/**
 * GET /api/products/milkmen/:milkman_id
 * Get all products for a milkman
 * Query params: available, limit, offset
 */
router.get('/milkmen/:milkman_id', productController.getProducts);

/**
 * POST /api/products/milkmen/:milkman_id
 * Add new product
 * Body: { product_type, price, unit?, is_available?, description? }
 */
router.post('/milkmen/:milkman_id', productController.addProduct);

/**
 * Product Orders
 */

/**
 * GET /api/products/milkmen/:milkman_id/orders
 * Get all product orders for a milkman
 * Query params: status, product_id, limit, offset
 */
router.get('/milkmen/:milkman_id/orders', productController.getProductOrders);

/**
 * GET /api/products/milkmen/:milkman_id/customers/:customer_id/orders
 * Get product orders for a specific customer
 */
router.get('/milkmen/:milkman_id/customers/:customer_id/orders', enforceMilkmanCustomerAccess(), productController.getCustomerProductOrders);

/**
 * POST /api/products/milkmen/:milkman_id/customers/:customer_id/orders
 * Create product order
 * Body: { product_id, quantity, delivery_date? }
 */
router.post('/milkmen/:milkman_id/customers/:customer_id/orders', enforceMilkmanCustomerAccess(), productController.createProductOrder);

/**
 * PUT /api/products/milkmen/:milkman_id/orders/:order_id
 * Update product order status
 * Body: { order_status }
 */
router.put('/milkmen/:milkman_id/orders/:order_id', productController.updateProductOrder);

/**
 * Sales Summary
 */

/**
 * GET /api/products/milkmen/:milkman_id/sales-summary
 * Get product sales summary
 */
router.get('/milkmen/:milkman_id/sales-summary', productController.getProductSalesSummary);

/**
 * Product by ID routes
 * Keep these after static sub-routes (/orders, /sales-summary, /customers/...)
 * to avoid matching strings like "sales-summary" as :product_id.
 */
router.get('/milkmen/:milkman_id/:product_id', productController.getProduct);
router.put('/milkmen/:milkman_id/:product_id', productController.updateProduct);
router.delete('/milkmen/:milkman_id/:product_id', productController.deleteProduct);

module.exports = router;
