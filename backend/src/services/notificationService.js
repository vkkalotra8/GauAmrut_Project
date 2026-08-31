const { Notification, User, Customer, Milkman } = require('../models');
const { sendEmailNotification, sendSmsNotification } = require('./notificationChannels');
const { emitToUser } = require('../realtime/socket');
const { getRuntimeSettings } = require('./adminSettingsService');

const createNotification = async ({
  recipientUserId,
  recipientRole,
  notificationType,
  title,
  message,
  relatedEntityId
}) => {
  const notification = await Notification.create({
    recipient_user_id: recipientUserId,
    recipient_role: recipientRole,
    notification_type: notificationType,
    title,
    message,
    related_entity_id: relatedEntityId || null
  });

  if (getRuntimeSettings().notifications.pushNotifications) {
    emitToUser(recipientUserId, 'notification:new', notification);
  }

  const user = await User.findByPk(recipientUserId);
  if (user?.email) {
    await sendEmailNotification({
      to: user.email,
      subject: title,
      message
    });
  }

  if (recipientRole === 'customer') {
    const customer = await Customer.findOne({ where: { user_id: recipientUserId } });
    if (customer?.mobile_number) {
      await sendSmsNotification({
        to: customer.mobile_number,
        message
      });
    }
  }

  if (recipientRole === 'milkman') {
    const milkman = await Milkman.findOne({ where: { user_id: recipientUserId } });
    if (milkman?.mobile_number) {
      await sendSmsNotification({
        to: milkman.mobile_number,
        message
      });
    }
  }

  return notification;
};

const listNotifications = async (recipientUserId, { limit = 20, offset = 0, unreadOnly = false } = {}) => {
  const where = { recipient_user_id: recipientUserId };
  if (unreadOnly) {
    where.is_read = false;
  }

  const notifications = await Notification.findAll({
    where,
    order: [['created_at', 'DESC']],
    limit,
    offset
  });

  const unreadCount = await Notification.count({
    where: { recipient_user_id: recipientUserId, is_read: false }
  });

  return { notifications, unreadCount };
};

const markRead = async (recipientUserId, notificationId) => {
  const notification = await Notification.findOne({
    where: { id: notificationId, recipient_user_id: recipientUserId }
  });

  if (!notification) {
    return null;
  }

  await notification.update({ is_read: true });
  return notification;
};

const markAllRead = async (recipientUserId) => {
  await Notification.update(
    { is_read: true },
    { where: { recipient_user_id: recipientUserId, is_read: false } }
  );
};

module.exports = {
  createNotification,
  listNotifications,
  markRead,
  markAllRead
};
