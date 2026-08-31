const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const PaymentRequest = sequelize.define('PaymentRequest', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  legacy_source_id: { type: DataTypes.INTEGER, allowNull: true, unique: true },
  customer_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' } },
  milkman_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' } },
  amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  payment_source: { type: DataTypes.ENUM('cash', 'upi_qr', 'razorpay', 'bank_transfer'), allowNull: false },
  reference_id: { type: DataTypes.STRING(100), allowNull: true },
  status: { type: DataTypes.ENUM('pending', 'processing', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
  risk_level: { type: DataTypes.ENUM('normal', 'review', 'high'), allowNull: false, defaultValue: 'normal' },
  risk_reasons: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  customer_note: { type: DataTypes.STRING(500), allowNull: true },
  reviewer_note: { type: DataTypes.STRING(500), allowNull: true },
  reviewed_by: { type: DataTypes.INTEGER, allowNull: true },
  reviewed_at: { type: DataTypes.DATE, allowNull: true },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  tableName: 'payment_requests',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id', 'status', 'created_at'] },
    { fields: ['customer_id', 'created_at'] },
    { unique: true, fields: ['payment_source', 'reference_id'] }
  ]
});

module.exports = PaymentRequest;
