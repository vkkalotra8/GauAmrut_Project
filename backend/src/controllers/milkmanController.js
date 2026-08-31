const {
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
} = require('../services/milkmanService');
const { Dispute, Customer } = require('../models');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');

/**
 * Get Milkman Profile Controller
 */
const getProfile = async (req, res) => {
  try {
    const milkmanId = req.params.id;

    // Verify user is accessing their own profile
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const profile = await getMilkmanProfile(milkmanId);

    res.status(200).json({
      success: true,
      message: 'Profile retrieved successfully',
      data: profile
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Update Milkman Profile Controller
 */
const updateProfile = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const { full_name, mobile_number, business_name, upi_id } = req.body;

    // Verify user is updating their own profile
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await updateMilkmanProfile(milkmanId, {
      full_name,
      mobile_number,
      business_name,
      upi_id
    });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Regenerate Milkman Code Controller
 */
const regenerateCode = async (req, res) => {
  try {
    const milkmanId = req.params.id;

    // Verify user is regenerating their own code
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await regenerateMilkmanCode(milkmanId);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get All Customers Controller
 */
const getCustomers = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const { status, shift, date } = req.query;

    // Verify user is accessing their own customers
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const customers = await getMilkmanCustomers(milkmanId, { status, shift, date });

    res.status(200).json({
      success: true,
      message: 'Customers retrieved successfully',
      data: {
        total_count: customers.length,
        customers
      }
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const saveCustomerRouteOrder = async (req, res) => {
  try {
    const milkmanId = Number.parseInt(req.params.id, 10);
    const { shift, customer_ids } = req.body || {};
    if (!Array.isArray(customer_ids) || customer_ids.length === 0) {
      return res.status(400).json({ success: false, message: 'customer_ids must be a non-empty array' });
    }

    const result = await updateCustomerRouteOrder(milkmanId, shift, customer_ids);
    return res.status(200).json({
      success: true,
      message: `${shift} delivery route saved successfully`,
      data: result
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Add New Customer Controller
 */
const addNewCustomer = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const {
      full_name, mobile_number, address, start_date, cow_rate, buffalo_rate,
      default_morning_cow_qty, default_morning_buffalo_qty,
      default_evening_cow_qty, default_evening_buffalo_qty
    } = req.body;

    // Verify user is adding to their own account
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    if (!full_name || !mobile_number) {
      return res.status(400).json({
        success: false,
        message: 'Full name and mobile number are required'
      });
    }

    if (!cow_rate || !buffalo_rate || Number(cow_rate) <= 0 || Number(buffalo_rate) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid cow_rate and buffalo_rate are required'
      });
    }

    const result = await addCustomer(milkmanId, {
      full_name,
      mobile_number,
      address,
      start_date,
      cow_rate,
      buffalo_rate,
      default_morning_cow_qty,
      default_morning_buffalo_qty,
      default_evening_cow_qty,
      default_evening_buffalo_qty
    });

    res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Update Customer Controller
 */
const updateCustomerInfo = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const customerId = req.params.customer_id;
    const {
      full_name, mobile_number, address, cow_rate, buffalo_rate,
      default_morning_cow_qty, default_morning_buffalo_qty,
      default_evening_cow_qty, default_evening_buffalo_qty
    } = req.body;

    // Verify user is updating their own customer
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await updateCustomer(milkmanId, customerId, {
      full_name,
      mobile_number,
      address,
      cow_rate,
      buffalo_rate,
      default_morning_cow_qty,
      default_morning_buffalo_qty,
      default_evening_cow_qty,
      default_evening_buffalo_qty
    });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Deactivate Customer Controller
 */
const deactivateCustomerAccount = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const customerId = req.params.customer_id;
    const { end_date } = req.body;

    // Verify user is deactivating their own customer
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await deactivateCustomer(milkmanId, customerId, end_date);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Reactivate Customer Controller
 */
const reactivateCustomerAccount = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const customerId = req.params.customer_id;

    if (req.user.milkman_id !== parseInt(milkmanId, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await reactivateCustomer(milkmanId, customerId);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Permanently Remove Customer Controller (history-safe soft removal)
 */
const removeCustomerPermanentlyAccount = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const customerId = req.params.customer_id;
    const { removal_date } = req.body;

    if (req.user.milkman_id !== parseInt(milkmanId, 10)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await removeCustomerPermanently(milkmanId, customerId, removal_date);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Dashboard Statistics Controller
 */
const getDashboardStats = async (req, res) => {
  try {
    const milkmanId = req.params.id;

    // Verify user is accessing their own dashboard
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const stats = await getMilkmanDashboardStats(milkmanId);

    res.status(200).json({
      success: true,
      message: 'Dashboard statistics retrieved',
      data: stats
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Disputes for Milkman Controller
 */
const getDisputesForMilkman = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const { status, shift, date } = req.query;
    const tokenMilkmanId = Number.parseInt(req.user.milkman_id, 10);
    const requestedMilkmanId = Number.parseInt(milkmanId, 10);

    if (!tokenMilkmanId || tokenMilkmanId !== requestedMilkmanId) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const whereClause = { milkman_id: parseInt(milkmanId, 10) };
    if (status && status !== 'all') {
      whereClause.status = status;
    }

    const disputes = await Dispute.findAll({
      where: whereClause,
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number'],
          required: false
        }
      ],
      order: [['created_at', 'DESC']]
    });

    const summary = {
      total: disputes.length,
      open: disputes.filter((d) => d.status === 'open').length,
      under_review: disputes.filter((d) => d.status === 'under_review').length,
      resolved: disputes.filter((d) => d.status === 'resolved').length,
      cancelled: disputes.filter((d) => d.status === 'cancelled').length
    };

    res.status(200).json({
      success: true,
      message: 'Disputes fetched successfully',
      data: {
        disputes,
        summary
      }
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Update Dispute for Milkman Controller
 */
const updateDisputeForMilkman = async (req, res) => {
  try {
    const milkmanId = req.params.id;
    const disputeId = req.params.dispute_id;
    const { status, resolution_notes } = req.body;
    const tokenMilkmanId = Number.parseInt(req.user.milkman_id, 10);
    const requestedMilkmanId = Number.parseInt(milkmanId, 10);

    if (!tokenMilkmanId || tokenMilkmanId !== requestedMilkmanId) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const allowedStatuses = ['open', 'under_review', 'resolved', 'cancelled'];
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dispute status'
      });
    }

    const dispute = await Dispute.findOne({
      where: {
        id: parseInt(disputeId, 10),
        milkman_id: parseInt(milkmanId, 10)
      }
    });

    if (!dispute) {
      return res.status(404).json({
        success: false,
        message: 'Dispute not found'
      });
    }

    const updateData = {};
    if (status) updateData.status = status;
    if (resolution_notes !== undefined) updateData.resolution_notes = resolution_notes;

    const updated = await dispute.update(updateData);

    res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY,
      data: updated
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  regenerateCode,
  getCustomers,
  saveCustomerRouteOrder,
  addNewCustomer,
  updateCustomerInfo,
  deactivateCustomerAccount,
  reactivateCustomerAccount,
  removeCustomerPermanentlyAccount,
  getDashboardStats,
  getDisputesForMilkman,
  updateDisputeForMilkman
};
