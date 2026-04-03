const express = require('express');
const router = express.Router();
const {
  login,
  registerAsMilkman,
  registerAsCustomer,
  logout,
  verifyToken
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateRequest, loginSchema, milkmanRegisterSchema, customerRegisterSchema } = require('../middleware/validation');

/**
 * POST /api/auth/login
 * Login endpoint for all users (Admin, Milkman, Customer)
 */
router.post('/login', validateRequest(loginSchema), login);

/**
 * POST /api/auth/register/milkman
 * Register as Milkman with Business Name
 */
router.post('/register/milkman', validateRequest(milkmanRegisterSchema), registerAsMilkman);

/**
 * POST /api/auth/register/customer
 * Register as Customer using Milkman Code
 */
router.post('/register/customer', validateRequest(customerRegisterSchema), registerAsCustomer);

/**
 * POST /api/auth/logout
 * Logout endpoint
 */
router.post('/logout', authenticate, logout);

/**
 * GET /api/auth/verify
 * Verify JWT token
 */
router.get('/verify', authenticate, verifyToken);

module.exports = router;
