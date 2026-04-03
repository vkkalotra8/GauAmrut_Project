const jwt = require('jsonwebtoken');
const { ERROR_MESSAGES } = require('../config/constants');
const { Customer, Milkman } = require('../models');
const { getJwtSecret } = require('../utils/helpers');

/**
 * Authentication Middleware
 * Verifies JWT token and attaches user info to request
 */
const authenticate = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED,
        code: 'NO_TOKEN'
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: ERROR_MESSAGES.TOKEN_EXPIRED,
        code: 'TOKEN_EXPIRED'
      });
    }
    return res.status(401).json({
      success: false,
      message: ERROR_MESSAGES.INVALID_TOKEN,
      code: 'INVALID_TOKEN'
    });
  }
};

/**
 * Authorization Middleware
 * Checks if user has required role
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED,
        code: 'NO_USER'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED,
        code: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

/**
 * Tenant Isolation Middleware
 * Ensures milkman can only access their own data
 */
const tenantIsolation = (req, res, next) => {
  if (req.user.role === 'milkman') {
    req.milkmanId = req.user.milkman_id;
  }
  next();
};

/**
 * Customer Isolation Middleware
 * Validates customer access and ensures they can only access their own data
 */
const customerIsolation = async (req, res, next) => {
  try {
    // Get customer_id from URL params
    const { customer_id } = req.params;

    if (!customer_id) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID is required',
        code: 'CUSTOMER_ID_REQUIRED'
      });
    }

    // Get customer record from database
    const customer = await Customer.findOne({ 
      where: { user_id: req.user.id } 
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer record not found',
        code: 'CUSTOMER_NOT_FOUND'
      });
    }

    const requestedCustomerId = Number.parseInt(customer_id, 10);

    // If route param is malformed (e.g. "undefined"), fall back to authenticated customer.
    // This avoids false "Access denied" while still enforcing tenant isolation.
    if (Number.isNaN(requestedCustomerId)) {
      req.customer = customer;
      return next();
    }

    // If frontend sends stale/mismatched customer_id, force it to authenticated customer.
    // This keeps tenant isolation strict while avoiding false "Access denied" screens.
    if (customer.id !== requestedCustomerId) {
      req.params.customer_id = String(customer.id);
    }

    // Attach customer data to request for controllers
    req.customer = customer;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
      code: 'ISOLATION_ERROR'
    });
  }
};

/**
 * Milkman Param Isolation Middleware
 * Ensures milkman can only access routes for their own milkman_id
 */
const enforceMilkmanAccess = (paramName = 'milkman_id') => {
  return async (req, res, next) => {
    if (req.user?.role !== 'milkman') {
      return next();
    }

    const rawParam = req.params?.[paramName];
    const requestedMilkmanId = parseInt(rawParam, 10);

    if (!rawParam || Number.isNaN(requestedMilkmanId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid milkman identifier',
        code: 'INVALID_MILKMAN_PARAM'
      });
    }

    let tokenMilkmanId = req.user.milkman_id;

    // Backward compatibility for older tokens that may not include milkman_id.
    // Resolve milkman_id from user_id to prevent false "Access denied" responses.
    if (!tokenMilkmanId) {
      const milkman = await Milkman.findOne({ where: { user_id: req.user.id } });
      if (milkman) {
        tokenMilkmanId = milkman.id;
        req.user.milkman_id = milkman.id;
      }
    }

    const tokenMilkmanIdNum = Number.parseInt(tokenMilkmanId, 10);
    if (!tokenMilkmanIdNum) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED,
        code: 'TENANT_ACCESS_DENIED'
      });
    }

    // If frontend sends stale/mismatched milkman_id, force it to authenticated milkman.
    if (requestedMilkmanId !== tokenMilkmanIdNum) {
      req.params[paramName] = String(tokenMilkmanIdNum);
    }

    req.user.milkman_id = tokenMilkmanIdNum;

    return next();
  };
};

module.exports = {
  authenticate,
  authorize,
  tenantIsolation,
  customerIsolation,
  enforceMilkmanAccess
};
