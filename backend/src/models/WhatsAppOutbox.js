const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const WhatsAppOutbox = sequelize.define('WhatsAppOutbox', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  event_key: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  mobile_number: { type: DataTypes.STRING(20), allowNull: false },
  template_name: { type: DataTypes.STRING(100), allowNull: false },
  parameters: { type: DataTypes.JSON, allowNull: false },
  status: { type: DataTypes.ENUM('pending', 'sending', 'sent', 'failed'), allowNull: false, defaultValue: 'pending' },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  next_attempt_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  sent_at: { type: DataTypes.DATE, allowNull: true },
  last_error: { type: DataTypes.STRING(500), allowNull: true },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'whatsapp_outbox', timestamps: false });

module.exports = WhatsAppOutbox;
