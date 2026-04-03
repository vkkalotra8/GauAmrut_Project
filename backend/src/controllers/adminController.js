const {
  getAdminDashboardStats,
  getAdminUsers,
  getAdminPayments,
  getAdminProducts,
  getAdminDisputes,
  getAdminActivityLogs,
  getAdminAnalytics
} = require('../services/adminService');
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

module.exports = {
  getDashboard,
  getUsers: handleRequest((req) => getAdminUsers(req.query)),
  getPayments: handleRequest((req) => getAdminPayments(req.query)),
  getProducts: handleRequest((req) => getAdminProducts(req.query)),
  getDisputes: handleRequest((req) => getAdminDisputes(req.query)),
  getActivityLogs: handleRequest((req) => getAdminActivityLogs(req.query)),
  getAnalytics: handleRequest(() => getAdminAnalytics())
};
