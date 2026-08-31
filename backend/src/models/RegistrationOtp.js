const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RegistrationOtp = sequelize.define('RegistrationOtp', {
  id: { type: DataTypes.STRING(36), primaryKey: true },
  email: { type: DataTypes.STRING(150), allowNull: false },
  mobile_number: { type: DataTypes.STRING(20), allowNull: false },
  email_otp_hash: { type: DataTypes.STRING(64), allowNull: false },
  whatsapp_otp_hash: { type: DataTypes.STRING(64), allowNull: true },
  whatsapp_required: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  consumed_at: { type: DataTypes.DATE, allowNull: true },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  tableName: 'registration_otps',
  timestamps: false,
  indexes: [{ fields: ['email', 'mobile_number'] }, { fields: ['expires_at'] }]
});

module.exports = RegistrationOtp;
