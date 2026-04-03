const { loginUser, registerMilkman, registerCustomer } = require('../services/authService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');

/**
 * Login Controller
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const result = await loginUser(email, password);

    res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.LOGGED_IN_SUCCESSFULLY,
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Register Milkman Controller
 */
const registerAsMilkman = async (req, res) => {
  try {
    const { full_name, mobile_number, email, password, business_name } = req.body;

    // Validate required fields
    if (!full_name || !mobile_number || !email || !password || !business_name) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }

    const result = await registerMilkman(full_name, mobile_number, email, password, business_name);

    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.REGISTERED_SUCCESSFULLY,
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Register Customer Controller
 */
const registerAsCustomer = async (req, res) => {
  try {
    const { full_name, mobile_number, email, password, milkman_code, start_date } = req.body;

    // Validate required fields
    if (!full_name || !mobile_number || !email || !password || !milkman_code) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }

    const result = await registerCustomer(full_name, mobile_number, email, password, milkman_code, start_date);

    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.REGISTERED_SUCCESSFULLY,
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Logout Controller
 */
const logout = async (req, res) => {
  try {
    // JWT tokens are stateless, so logout is just a client-side operation
    // However, we can perform cleanup if needed (e.g., invalidate refresh tokens)
    
    res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.LOGGED_OUT_SUCCESSFULLY,
      data: null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Verify Token Controller
 */
const verifyToken = async (req, res) => {
  try {
    // If request reaches here, token is valid (verified by middleware)
    res.status(200).json({
      success: true,
      message: 'Token is valid',
      data: {
        user: req.user
      }
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: ERROR_MESSAGES.INVALID_TOKEN
    });
  }
};

module.exports = {
  login,
  registerAsMilkman,
  registerAsCustomer,
  logout,
  verifyToken
};
