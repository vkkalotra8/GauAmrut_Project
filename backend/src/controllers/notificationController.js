const notificationService = require('../services/notificationService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');

const getNotifications = async (req, res) => {
  try {
    const { limit, offset, unread_only } = req.query;
    const result = await notificationService.listNotifications(req.user.id, {
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
      unreadOnly: unread_only === 'true'
    });

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.OPERATION_SUCCESSFUL,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const { notification_id } = req.params;
    const notification = await notificationService.markRead(
      req.user.id,
      parseInt(notification_id, 10)
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY,
      data: notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    await notificationService.markAllRead(req.user.id);

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead
};
