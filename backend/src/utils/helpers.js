/**
 * Resolve JWT secret from environment
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV !== 'test') {
    throw new Error('JWT_SECRET is required');
  }
  return secret || 'test_jwt_secret';
};

/**
 * Generate Milkman Code
 * Creates a unique 8-character alphanumeric code
 */
const generateMilkmanCode = () => {
  const { MILKMAN_CODE_CONFIG } = require('../config/constants');
  let code = '';
  
  for (let i = 0; i < MILKMAN_CODE_CONFIG.LENGTH; i++) {
    code += MILKMAN_CODE_CONFIG.CHARACTERS.charAt(
      Math.floor(Math.random() * MILKMAN_CODE_CONFIG.CHARACTERS.length)
    );
  }
  
  return code;
};

/**
 * Create API Response
 */
const createResponse = (success, message, data = null, statusCode = 200) => {
  return {
    success,
    message,
    ...(data && { data }),
    statusCode
  };
};

/**
 * Hash Password
 */
const hashPassword = async (password) => {
  const bcrypt = require('bcryptjs');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

/**
 * Compare Password
 */
const comparePassword = async (password, hash) => {
  const bcrypt = require('bcryptjs');
  return bcrypt.compare(password, hash);
};

/**
 * Generate JWT Token
 */
const generateToken = (payload) => {
  const jwt = require('jsonwebtoken');
  const { getRuntimeSettings } = require('../services/adminSettingsService');
  const configuredMinutes = Number(getRuntimeSettings().security.sessionTimeout || 30);
  const token = jwt.sign(
    payload,
    getJwtSecret(),
    { expiresIn: `${configuredMinutes}m` }
  );
  return token;
};

/**
 * Format Date
 */
const formatDate = (date) => {
  return new Date(date).toISOString().split('T')[0];
};

/**
 * Calculate Month Start and End Dates
 */
const getMonthDateRange = (year, month) => {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate)
  };
};

/**
 * Validate Email
 */
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Check Password Strength
 */
const isStrongPassword = (password) => {
  // Minimum 8 characters, at least one uppercase, one lowercase, one digit
  const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  return strongRegex.test(password);
};

module.exports = {
  generateMilkmanCode,
  getJwtSecret,
  createResponse,
  hashPassword,
  comparePassword,
  generateToken,
  formatDate,
  getMonthDateRange,
  validateEmail,
  isStrongPassword
};
