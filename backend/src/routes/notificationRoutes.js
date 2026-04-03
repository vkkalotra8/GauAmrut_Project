const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const notificationController = require('../controllers/notificationController');

router.use(authenticate);

/**
 * GET /api/notifications
 * Query: limit, offset, unread_only
 */
router.get('/', notificationController.getNotifications);

/**
 * PATCH /api/notifications/:notification_id/read
 */
router.patch('/:notification_id/read', notificationController.markNotificationRead);

/**
 * PATCH /api/notifications/read-all
 */
router.patch('/read-all', notificationController.markAllNotificationsRead);

module.exports = router;
