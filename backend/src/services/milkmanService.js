const { Milkman, Customer, User } = require('../models');
const { generateMilkmanCode } = require('../utils/helpers');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const { sequelize } = require('../config/database');
const { getAdjustmentsForSheet } = require('./deliveryAdjustmentService');
const { readThrough, invalidateMilkmanCache } = require('./cacheService');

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
      upi_id: milkman.upi_id,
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
    if (updateData.upi_id && (String(updateData.upi_id).trim().length > 100 || !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(String(updateData.upi_id).trim()))) {
      throw { statusCode: 400, message: 'Enter a valid UPI ID, for example name@bank.' };
    }
    const milkman = await Milkman.findByPk(milkmanId);

    if (!milkman) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.MILKMAN_NOT_FOUND
      };
    }

    // Only allow updating specific fields
    const allowedFields = ['full_name', 'mobile_number', 'business_name', 'upi_id'];
    const dataToUpdate = {};

    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        dataToUpdate[field] = field === 'upi_id' ? (String(updateData[field]).trim() || null) : updateData[field];
      }
    });

    const updatedMilkman = await milkman.update(dataToUpdate);
    await invalidateMilkmanCache(milkmanId, ['dashboard']);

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

    const oldCode = milkman.milkman_code;
    milkman.milkman_code = newCode;
    await milkman.save();

    return {
      message: 'Milkman code regenerated successfully',
      data: {
        old_code: oldCode,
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
    const normalizedFilters = {
      status: filters.status || 'all',
      shift: filters.shift || 'all',
      date: filters.date || 'none'
    };
    return readThrough({
      milkmanId,
      type: 'customers',
      key: [normalizedFilters.status, normalizedFilters.shift, normalizedFilters.date].join(':'),
      loader: async () => {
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
        'default_morning_cow_qty',
        'default_morning_buffalo_qty',
        'default_evening_cow_qty',
        'default_evening_buffalo_qty',
        'morning_route_order',
        'evening_route_order',
        'preferred_language',
        'start_date',
        'end_date',
        'is_active',
        'is_removed',
        'removed_at',
        'created_at'
      ],
      order: filters.shift === 'morning' || filters.shift === 'evening'
        ? [[`${filters.shift}_route_order`, 'ASC'], ['created_at', 'ASC']]
        : [['created_at', 'DESC']]
    });

    if (filters.date && ['morning', 'evening'].includes(filters.shift)) {
      const adjustments = await getAdjustmentsForSheet(milkmanId, filters.date, filters.shift);
      const byCustomer = new Map();
      adjustments.forEach((adjustment) => {
        const list = byCustomer.get(adjustment.customer_id) || [];
        list.push(adjustment.toJSON());
        byCustomer.set(adjustment.customer_id, list);
      });
      return customers.map((customer) => ({
        ...customer.toJSON(),
        delivery_adjustments: byCustomer.get(customer.id) || []
      }));
    }

    return customers.map((customer) => customer.toJSON());
      }
    });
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
      default_morning_cow_qty: customerData.default_morning_cow_qty || 0,
      default_morning_buffalo_qty: customerData.default_morning_buffalo_qty || 0,
      default_evening_cow_qty: customerData.default_evening_cow_qty || 0,
      default_evening_buffalo_qty: customerData.default_evening_buffalo_qty || 0,
      start_date: customerData.start_date || new Date(),
      is_active: true
    });
    await invalidateMilkmanCache(milkmanId);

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
    const allowedFields = [
      'full_name', 'mobile_number', 'address', 'cow_rate', 'buffalo_rate',
      'default_morning_cow_qty', 'default_morning_buffalo_qty',
      'default_evening_cow_qty', 'default_evening_buffalo_qty'
    ];
    const dataToUpdate = {};

    allowedFields.forEach(field => {
      if (updateData[field] !== undefined && updateData[field] !== null) {
        dataToUpdate[field] = updateData[field];
      }
    });

    const updatedCustomer = await customer.update(dataToUpdate);
    await invalidateMilkmanCache(milkmanId);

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
    await invalidateMilkmanCache(milkmanId);

    return {
      message: 'Customer deactivated successfully. Historical data preserved.',
      data: customer
    };
  } catch (error) {
    throw error;
  }
};

const updateCustomerRouteOrder = async (milkmanId, shift, customerIds) => {
  if (!['morning', 'evening'].includes(shift)) {
    throw { statusCode: 400, message: 'Shift must be morning or evening' };
  }

  const normalizedIds = customerIds.map((id) => Number.parseInt(id, 10));
  if (normalizedIds.some(Number.isNaN) || new Set(normalizedIds).size !== normalizedIds.length) {
    throw { statusCode: 400, message: 'Customer route contains invalid or duplicate identifiers' };
  }

  const result = await sequelize.transaction(async (transaction) => {
    const routeField = `${shift}_route_order`;
    const allCustomers = await Customer.findAll({
      where: { milkman_id: milkmanId, is_active: true, is_removed: false },
      attributes: ['id'],
      order: [[routeField, 'ASC'], ['created_at', 'ASC']],
      transaction
    });
    const ownedIds = new Set(allCustomers.map((customer) => customer.id));
    if (normalizedIds.some((customerId) => !ownedIds.has(customerId))) {
      throw { statusCode: 403, message: 'Route contains a customer outside this milkman account' };
    }

    const selectedIds = new Set(normalizedIds);
    const completeRoute = [
      ...normalizedIds,
      ...allCustomers.map((customer) => customer.id).filter((id) => !selectedIds.has(id))
    ];
    await Promise.all(completeRoute.map((customerId, index) => Customer.update(
      { [routeField]: index + 1 },
      { where: { id: customerId, milkman_id: milkmanId }, transaction }
    )));

    return { shift, updated_count: normalizedIds.length };
  });
  await invalidateMilkmanCache(milkmanId, ['customers']);
  return result;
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
    await invalidateMilkmanCache(milkmanId);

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
    await invalidateMilkmanCache(milkmanId);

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
    return readThrough({
      milkmanId,
      type: 'dashboard',
      key: 'summary',
      loader: async () => {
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
      }
    });
  } catch (error) {
    throw error;
  }
};

module.exports = {
  getMilkmanProfile,
  updateMilkmanProfile,
  regenerateMilkmanCode,
  getMilkmanCustomers,
  updateCustomerRouteOrder,
  addCustomer,
  updateCustomer,
  deactivateCustomer,
  reactivateCustomer,
  removeCustomerPermanently,
  getMilkmanDashboardStats
};

