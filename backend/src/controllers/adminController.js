const {
  getAdminDashboardStats,
  getAdminUsers,
  getAdminPayments,
  getAdminProducts,
  getAdminDisputes,
  getAdminActivityLogs,
  getAdminAnalytics
} = require('../services/adminService');
const {
  getAdminAccessList,
  updateAdminAccessRole,
  updateAdminUserLifecycle,
  getAdminOperations,
  updateAdminDispute,
  getAdminOrders,
  updateAdminProductAvailability
} = require('../services/adminService');
const { getAdminRequestList } = require('../services/paymentRequestService');
const {
  getAdminSettings,
  updateAdminSettingsSection,
  resetAdminSettingsSection,
  runManualBackup,
  SECTION_IDS
} = require('../services/adminSettingsService');
const { ERROR_MESSAGES } = require('../config/constants');

const handleRequest = (handler) => async (req, res) => {
  try {
    const data = await handler(req);
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const getDashboard = async (req, res) => {
  try {
    const data = await getAdminDashboardStats();
    res.status(200).json({
      success: true,
      message: 'Admin dashboard data retrieved successfully',
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const getPaymentRequests = async (req, res) => {
  try {
    const requests = await getAdminRequestList(req.query || {});
    res.status(200).json({
      success: true,
      data: { requests }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const getSettings = async (req, res) => {
  try {
    const data = await getAdminSettings();
    res.status(200).json({
      success: true,
      message: 'Admin settings retrieved successfully',
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const validateSection = (section) => {
  if (!SECTION_IDS.includes(section)) {
    const error = new Error('Invalid admin settings section');
    error.statusCode = 400;
    throw error;
  }
};

const saveSettingsSection = async (req, res) => {
  try {
    const { section } = req.params;
    validateSection(section);

    const data = await updateAdminSettingsSection(section, req.body || {});
    res.status(200).json({
      success: true,
      message: `${section.charAt(0).toUpperCase() + section.slice(1)} settings saved successfully`,
      data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const resetSettingsSection = async (req, res) => {
  try {
    const { section } = req.params;
    validateSection(section);

    const data = await resetAdminSettingsSection(section);
    res.status(200).json({
      success: true,
      message: `${section.charAt(0).toUpperCase() + section.slice(1)} settings reset successfully`,
      data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const triggerManualBackup = async (req, res) => {
  try {
    const data = await runManualBackup();
    res.status(200).json({
      success: true,
      message: 'Database backup created and verified successfully',
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const getAccessControl = async (req, res) => {
  try {
    const data = await getAdminAccessList();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

const updateAccessRole = async (req, res) => {
  try {
    const data = await updateAdminAccessRole({ actorId: req.user.id, targetId: Number(req.params.admin_id), adminRole: req.body.admin_role });
    return res.status(200).json({ success: true, message: 'Administrator access role updated successfully.', data });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

const updateUserLifecycle = async (req, res) => {
  try {
    const data = await updateAdminUserLifecycle({ actorId: req.user.id, targetId: Number(req.params.user_id), payload: req.body || {} });
    return res.status(200).json({ success: true, message: 'User lifecycle updated successfully.', data });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

const updateDispute = async (req, res) => {
  try {
    const data = await updateAdminDispute({
      actorId: req.user.id,
      disputeId: Number(req.params.dispute_id),
      payload: req.body || {}
    });
    return res.status(200).json({ success: true, message: 'Dispute updated successfully.', data });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

const updateProductAvailability = async (req, res) => {
  try {
    const data = await updateAdminProductAvailability({
      actorId: req.user.id,
      productId: Number(req.params.product_id),
      isAvailable: req.body?.is_available,
      reason: req.body?.reason
    });
    return res.status(200).json({ success: true, message: 'Product availability updated successfully.', data });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

module.exports = {
  getDashboard,
  getPaymentRequests,
  getUsers: handleRequest((req) => getAdminUsers(req.query)),
  getPayments: handleRequest((req) => getAdminPayments(req.query)),
  getOperations: handleRequest((req) => getAdminOperations(req.query)),
  getProducts: handleRequest((req) => getAdminProducts(req.query)),
  getOrders: handleRequest((req) => getAdminOrders(req.query)),
  getDisputes: handleRequest((req) => getAdminDisputes(req.query)),
  getActivityLogs: handleRequest((req) => getAdminActivityLogs(req.query)),
  getAnalytics: handleRequest(() => getAdminAnalytics()),
  getSettings,
  saveSettingsSection,
  resetSettingsSection,
  triggerManualBackup,
  getAccessControl,
  updateAccessRole,
  updateUserLifecycle,
  updateDispute,
  updateProductAvailability
};
