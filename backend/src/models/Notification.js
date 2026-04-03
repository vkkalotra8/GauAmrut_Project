const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { NOTIFICATION_TYPES } = require('../config/constants');

const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  recipient_user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  recipient_role: {
    type: DataTypes.ENUM('admin', 'milkman', 'customer'),
    allowNull: false
  },
  notification_type: {
    type: DataTypes.ENUM(
      NOTIFICATION_TYPES.BILL_GENERATED,
      NOTIFICATION_TYPES.PAYMENT_CONFIRMED,
      NOTIFICATION_TYPES.ORDER_UPDATE,
      NOTIFICATION_TYPES.DISPUTE_RAISED,
      NOTIFICATION_TYPES.ACCOUNT_STATUS,
      NOTIFICATION_TYPES.OTHER
    ),
    allowNull: false
  },
  title: {
    type: DataTypes.STRING(150),
    allowNull: false
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  is_read: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  related_entity_id: {
    type: DataTypes.INTEGER
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'notifications',
  timestamps: false,
  indexes: [
    { fields: ['recipient_user_id', 'is_read'] },
    { fields: ['notification_type'] }
  ]
});

module.exports = Notification;
