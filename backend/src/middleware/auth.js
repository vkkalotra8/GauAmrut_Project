const jwt = require('jsonwebtoken');
const { ERROR_MESSAGES } = require('../config/constants');
const { Customer, Milkman, User } = require('../models');
const { getJwtSecret } = require('../utils/helpers');
const { getAdminPermissions, normalizeAdminRole } = require('../config/adminPermissions');

const parsePositiveIdentifier = (value) => {
  const normalized = String(value ?? '').trim();
  if (!/^[1-9]\d*$/.test(normalized)) return null;
  const identifier = Number(normalized);
  return Number.isSafeInteger(identifier) ? identifier : null;
};

const auditTenantDenial = async (req, details) => {
  try {
    await Customer.sequelize.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
       VALUES (:userId, 'tenant_access_denied', 'security', :entityId, :details, :ipAddress, NOW())`,
      { replacements: {
        userId: req.user?.id,
        entityId: parsePositiveIdentifier(details.requested_identifier),
        details: JSON.stringify({ ...details,
          requested_identifier: String(details.requested_identifier ?? '').slice(0, 100),
          method: req.method, path: String(req.originalUrl || req.url || '').slice(0, 500)
        }),
        ipAddress: String(req.ip || req.socket?.remoteAddress || '').slice(0, 45) || null
      } }
    );
  } catch (error) {
    console.warn('Unable to write tenant access audit log:', error.message);
  }
};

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

    const requestedCustomerId = parsePositiveIdentifier(customer_id);
    if (!requestedCustomerId) {
      await auditTenantDenial(req, { scope: 'customer', reason: 'malformed_identifier',
        requested_identifier: customer_id, authenticated_identifier: customer.id });
      return res.status(400).json({
        success: false, message: 'Invalid customer identifier', code: 'INVALID_CUSTOMER_PARAM'
      });
    }

    if (customer.id !== requestedCustomerId) {
      await auditTenantDenial(req, { scope: 'customer', reason: 'tenant_mismatch',
        requested_identifier: customer_id, authenticated_identifier: customer.id });
      return res.status(403).json({
        success: false, message: ERROR_MESSAGES.ACCESS_DENIED, code: 'TENANT_ACCESS_DENIED'
      });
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

const authorizeAdminPermission = (permission) => async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: ERROR_MESSAGES.ACCESS_DENIED, code: 'ADMIN_REQUIRED' });
    }

    const admin = await User.findByPk(req.user.id, {
      attributes: ['id', 'role', 'admin_role', 'is_active']
    });
    if (!admin || admin.role !== 'admin' || !admin.is_active) {
      return res.status(403).json({ success: false, message: ERROR_MESSAGES.ACCESS_DENIED, code: 'ADMIN_ACCOUNT_INACTIVE' });
    }

    const adminRole = normalizeAdminRole(admin.admin_role || 'super_admin');
    const permissions = getAdminPermissions(adminRole);
    if (!permissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this administrator feature.',
        code: 'ADMIN_PERMISSION_DENIED',
        required_permission: permission
      });
    }

    req.adminAccess = { admin_role: adminRole, permissions };
    next();
  } catch (error) {
    next(error);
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
    const requestedMilkmanId = parsePositiveIdentifier(rawParam);

    if (!requestedMilkmanId) {
      await auditTenantDenial(req, { scope: 'milkman', reason: 'malformed_identifier',
        requested_identifier: rawParam, authenticated_identifier: req.user.milkman_id || null });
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

    if (requestedMilkmanId !== tokenMilkmanIdNum) {
      await auditTenantDenial(req, { scope: 'milkman', reason: 'tenant_mismatch',
        requested_identifier: rawParam, authenticated_identifier: tokenMilkmanIdNum });
      return res.status(403).json({
        success: false, message: ERROR_MESSAGES.ACCESS_DENIED, code: 'TENANT_ACCESS_DENIED'
      });
    }

    req.user.milkman_id = tokenMilkmanIdNum;

    return next();
  };
};

const enforceMilkmanCustomerAccess = (paramName = 'customer_id') => async (req, res, next) => {
  const rawParam = req.params?.[paramName];
  const customerId = parsePositiveIdentifier(rawParam);
  if (!customerId) {
    await auditTenantDenial(req, { scope: 'milkman_customer', reason: 'malformed_identifier',
      requested_identifier: rawParam, authenticated_identifier: req.user?.milkman_id || null });
    return res.status(400).json({
      success: false, message: 'Invalid customer identifier', code: 'INVALID_CUSTOMER_PARAM'
    });
  }
  const customer = await Customer.findOne({
    where: { id: customerId, milkman_id: req.user.milkman_id },
    attributes: ['id', 'milkman_id']
  });
  if (!customer) {
    await auditTenantDenial(req, { scope: 'milkman_customer', reason: 'tenant_mismatch',
      requested_identifier: rawParam, authenticated_identifier: req.user.milkman_id });
    return res.status(403).json({
      success: false, message: ERROR_MESSAGES.ACCESS_DENIED, code: 'TENANT_ACCESS_DENIED'
    });
  }
  req.customer = customer;
  return next();
};

module.exports = {
  authenticate,
  authorize,
  authorizeAdminPermission,
  tenantIsolation,
  customerIsolation,
  enforceMilkmanAccess,
  enforceMilkmanCustomerAccess
};
