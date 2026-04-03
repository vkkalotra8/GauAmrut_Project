const { Milkman, Customer, User } = require('../models');
const { generateMilkmanCode } = require('../utils/helpers');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');

/**
 * Get Milkman Profile
 */
const getMilkmanProfile = async (milkmanId) => {
  try {
    const milkman = await Milkman.findByPk(milkmanId, {
      include: [
        {
          model: User,
          attributes: ['id', 'email', 'is_active', 'created_at']
        }
      ]
    });

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    return {
      id: milkman.id,
      user_id: milkman.user_id,
      full_name: milkman.full_name,
      mobile_number: milkman.mobile_number,
      business_name: milkman.business_name,
      milkman_code: milkman.milkman_code,
      is_verified: milkman.is_verified,
      subscription_status: milkman.subscription_status,
      email: milkman.User.email,
      created_at: milkman.created_at,
      updated_at: milkman.updated_at
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Update Milkman Profile
 */
const updateMilkmanProfile = async (milkmanId, updateData) => {
  try {
    const milkman = await Milkman.findByPk(milkmanId);

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    // Only allow updating specific fields
    const allowedFields = ['full_name', 'mobile_number', 'business_name'];
    const dataToUpdate = {};

    allowedFields.forEach(field => {
      if (updateData[field]) {
        dataToUpdate[field] = updateData[field];
      }
    });

    const updatedMilkman = await milkman.update(dataToUpdate);

    return {
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY,
      data: updatedMilkman
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Regenerate Milkman Code
 */
const regenerateMilkmanCode = async (milkmanId) => {
  try {
    const milkman = await Milkman.findByPk(milkmanId);

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    // Generate unique new code
    let newCode;
    let isUnique = false;

    while (!isUnique) {
      newCode = generateMilkmanCode();
      const existing = await Milkman.findOne({ where: { milkman_code: newCode } });
      if (!existing) {
        isUnique = true;
      }
    }

    milkman.milkman_code = newCode;
    await milkman.save();

    return {
      message: 'Milkman code regenerated successfully',
      data: {
        old_code: milkman.milkman_code,
        new_code: newCode
      }
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get All Customers for Milkman
 */
const getMilkmanCustomers = async (milkmanId, filters = {}) => {
  try {
    const whereClause = { milkman_id: milkmanId };

    // Filter by active status
    if (filters.status === 'active') {
      whereClause.is_active = true;
      whereClause.is_removed = false;
    } else if (filters.status === 'inactive') {
      whereClause.is_active = false;
      whereClause.is_removed = false;
    } else if (filters.status === 'removed') {
      whereClause.is_removed = true;
    }

    const customers = await Customer.findAll({
      where: whereClause,
      attributes: [
        'id',
        'full_name',
        'mobile_number',
        'address',
        'cow_rate',
        'buffalo_rate',
        'start_date',
        'end_date',
        'is_active',
        'is_removed',
        'removed_at',
        'created_at'
      ],
      order: [['created_at', 'DESC']]
    });

    return customers;
  } catch (error) {
    throw error;
  }
};

/**
 * Add New Customer to Milkman
 */
const addCustomer = async (milkmanId, customerData) => {
  try {
    const milkman = await Milkman.findByPk(milkmanId);

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    // Check if customer email already exists in this milkman's account
    const existingCustomer = await Customer.findOne({
      where: {
        milkman_id: milkmanId,
        full_name: customerData.full_name,
        mobile_number: customerData.mobile_number,
        is_removed: false
      }
    });

    if (existingCustomer) {
      throw {
        statusCode: 409,
        message: ERROR_MESSAGES.DUPLICATE_CUSTOMER
      };
    }

    const customer = await Customer.create({
      milkman_id: milkmanId,
      full_name: customerData.full_name,
      mobile_number: customerData.mobile_number,
      address: customerData.address || null,
      cow_rate: customerData.cow_rate,
      buffalo_rate: customerData.buffalo_rate,
      start_date: customerData.start_date || new Date(),
      is_active: true
    });

    return {
      message: SUCCESS_MESSAGES.CREATED_SUCCESSFULLY,
      data: customer
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Update Customer Details
 */
const updateCustomer = async (milkmanId, customerId, updateData) => {
  try {
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    // Only allow updating specific fields
    const allowedFields = ['full_name', 'mobile_number', 'address', 'cow_rate', 'buffalo_rate'];
    const dataToUpdate = {};

    allowedFields.forEach(field => {
      if (updateData[field]) {
        dataToUpdate[field] = updateData[field];
      }
    });

    const updatedCustomer = await customer.update(dataToUpdate);

    return {
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY,
      data: updatedCustomer
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Deactivate Customer
 */
const deactivateCustomer = async (milkmanId, customerId, endDate) => {
  try {
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    if (customer.is_removed) {
      throw {
        statusCode: 400,
        message: 'Removed customer cannot be deactivated again'
      };
    }

    // Update customer with end date and deactivate
    customer.is_active = false;
    customer.end_date = endDate || new Date();
    await customer.save();

    if (customer.user_id) {
      await User.update({ is_active: false }, { where: { id: customer.user_id } });
    }

    return {
      message: 'Customer deactivated successfully. Historical data preserved.',
      data: customer
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Reactivate Customer
 */
const reactivateCustomer = async (milkmanId, customerId) => {
  try {
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    if (customer.is_removed) {
      throw {
        statusCode: 400,
        message: 'Removed customer cannot be reactivated'
      };
    }

    customer.is_active = true;
    customer.end_date = null;
    await customer.save();

    if (customer.user_id) {
      await User.update({ is_active: true }, { where: { id: customer.user_id } });
    }

    return {
      message: 'Customer reactivated successfully',
      data: customer
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Mark Customer Permanently Removed
 */
const removeCustomerPermanently = async (milkmanId, customerId, removalDate) => {
  try {
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    if (customer.is_removed) {
      return {
        message: 'Customer is already permanently removed. Historical data preserved.',
        data: customer
      };
    }

    const effectiveRemovalDate = removalDate || new Date();
    customer.is_active = false;
    customer.is_removed = true;
    customer.removed_at = effectiveRemovalDate;
    customer.end_date = customer.end_date || effectiveRemovalDate;
    await customer.save();

    if (customer.user_id) {
      await User.update({ is_active: false }, { where: { id: customer.user_id } });
    }

    return {
      message: 'Customer permanently removed from active operations. Historical data preserved.',
      data: customer
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get Milkman Dashboard Statistics
 */
const getMilkmanDashboardStats = async (milkmanId) => {
  try {
    const milkman = await Milkman.findByPk(milkmanId);

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    // Get active customers count
    const activeCustomersCount = await Customer.count({
      where: {
        milkman_id: milkmanId,
        is_active: true
      }
    });

    // Get all customers count
    const totalCustomersCount = await Customer.count({
      where: {
        milkman_id: milkmanId
      }
    });

    return {
      business_name: milkman.business_name,
      full_name: milkman.full_name,
      active_customers: activeCustomersCount,
      total_customers: totalCustomersCount,
      subscription_status: milkman.subscription_status,
      registration_date: milkman.created_at
    };
  } catch (error) {
    throw error;
  }
};

module.exports = {
  getMilkmanProfile,
  updateMilkmanProfile,
  regenerateMilkmanCode,
  getMilkmanCustomers,
  addCustomer,
  updateCustomer,
  deactivateCustomer,
  reactivateCustomer,
  removeCustomerPermanently,
  getMilkmanDashboardStats
};

