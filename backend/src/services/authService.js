const { User, Milkman, Customer } = require('../models');
const { hashPassword, comparePassword, generateToken, generateMilkmanCode } = require('../utils/helpers');
const { ERROR_MESSAGES, SUCCESS_MESSAGES, USER_ROLES } = require('../config/constants');

/**
 * Register User (Base function for all roles)
 */
const registerUser = async (email, password, role) => {
  try {
    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      throw {
        statusCode: 409,
        message: ERROR_MESSAGES.USER_ALREADY_EXISTS
      };
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const user = await User.create({
      email,
      password_hash: passwordHash,
      role,
      is_active: true
    });

    return user;
  } catch (error) {
    throw error;
  }
};

/**
 * Login User
 */
const loginUser = async (email, password) => {
  try {
    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      throw {
        statusCode: 401,
        message: ERROR_MESSAGES.INVALID_CREDENTIALS
      };
    }

    // Check if user is active
    if (!user.is_active) {
      throw {
        statusCode: 403,
        message: 'Account is inactive. Contact admin.'
      };
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      throw {
        statusCode: 401,
        message: ERROR_MESSAGES.INVALID_CREDENTIALS
      };
    }

    // Get additional role-specific data
    let userData = {
      id: user.id,
      email: user.email,
      role: user.role
    };

    if (user.role === USER_ROLES.MILKMAN) {
      const milkman = await Milkman.findOne({ where: { user_id: user.id } });
      userData = {
        ...userData,
        milkman_id: milkman.id,
        full_name: milkman.full_name,
        business_name: milkman.business_name,
        milkman_code: milkman.milkman_code,
        is_verified: milkman.is_verified,
        subscription_status: milkman.subscription_status
      };
    } else if (user.role === USER_ROLES.CUSTOMER) {
      const customer = await Customer.findOne({ where: { user_id: user.id } });
      userData = {
        ...userData,
        customer_id: customer.id,
        full_name: customer.full_name,
        milkman_id: customer.milkman_id
      };
    }

    // Generate JWT token with role-specific identifiers for tenant isolation middleware
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role
    };

    if (userData.milkman_id) {
      tokenPayload.milkman_id = userData.milkman_id;
    }

    if (userData.customer_id) {
      tokenPayload.customer_id = userData.customer_id;
      tokenPayload.milkman_id = userData.milkman_id;
    }

    const token = generateToken(tokenPayload);

    return {
      user: userData,
      token
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Register Milkman
 */
const registerMilkman = async (fullName, mobileNumber, email, password, businessName) => {
  try {
    // Create user
    const user = await registerUser(email, password, USER_ROLES.MILKMAN);

    // Generate unique milkman code
    let milkmanCode;
    let isUnique = false;

    while (!isUnique) {
      milkmanCode = generateMilkmanCode();
      const existing = await Milkman.findOne({ where: { milkman_code: milkmanCode } });
      if (!existing) {
        isUnique = true;
      }
    }

    // Create milkman record
    const milkman = await Milkman.create({
      user_id: user.id,
      full_name: fullName,
      mobile_number: mobileNumber,
      business_name: businessName,
      milkman_code: milkmanCode,
      is_verified: false,
      subscription_status: 'active',
      subscription_plan: 1 // Default to starter plan
    });

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      milkman_id: milkman.id
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        milkman_id: milkman.id,
        full_name: milkman.full_name,
        business_name: milkman.business_name,
        milkman_code: milkman.milkman_code,
        mobile_number: milkman.mobile_number
      },
      token,
      message: 'Milkman registered successfully. Share your milkman code with customers!'
    };
  } catch (error) {
    // Cleanup user if milkman creation fails
    if (error.statusCode !== 409) {
      await User.destroy({ where: { email } });
    }
    throw error;
  }
};

/**
 * Register Customer using Milkman Code
 */
const registerCustomer = async (fullName, mobileNumber, email, password, milkmanCode, startDate) => {
  try {
    // Validate milkman code
    const milkman = await Milkman.findOne({ where: { milkman_code: milkmanCode } });
    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.INVALID_MILKMAN_CODE
      };
    }

    // Create user
    const user = await registerUser(email, password, USER_ROLES.CUSTOMER);

    // Create customer record
    const customer = await Customer.create({
      user_id: user.id,
      milkman_id: milkman.id,
      full_name: fullName,
      mobile_number: mobileNumber,
      start_date: startDate || new Date(),
      is_active: true
    });

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      customer_id: customer.id,
      milkman_id: milkman.id
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        customer_id: customer.id,
        full_name: customer.full_name,
        milkman_id: milkman.id,
        milkman_business_name: milkman.business_name,
        mobile_number: customer.mobile_number
      },
      token,
      message: `Successfully connected to ${milkman.business_name}`
    };
  } catch (error) {
    // Cleanup user if customer creation fails
    if (error.statusCode !== 409 && error.statusCode !== 404) {
      await User.destroy({ where: { email } });
    }
    throw error;
  }
};

module.exports = {
  registerUser,
  loginUser,
  registerMilkman,
  registerCustomer
};
