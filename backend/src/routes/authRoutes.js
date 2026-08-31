const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  login,
  registerAsMilkman,
  registerAsCustomer,
  logout,
  verifyToken,
  requestOtp
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateRequest, loginSchema, milkmanRegisterSchema, customerRegisterSchema, registrationOtpSchema } = require('../middleware/validation');

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification requests. Please try again later.' }
});

router.post('/register/request-otp', otpLimiter, validateRequest(registrationOtpSchema), requestOtp);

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
