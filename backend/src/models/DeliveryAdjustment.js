const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DeliveryAdjustment = sequelize.define('DeliveryAdjustment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  customer_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' } },
  milkman_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' } },
  adjustment_type: { type: DataTypes.ENUM('vacation', 'extra'), allowNull: false },
  start_date: { type: DataTypes.DATEONLY, allowNull: false },
  end_date: { type: DataTypes.DATEONLY, allowNull: false },
  shift: { type: DataTypes.ENUM('all', 'morning', 'evening'), allowNull: false, defaultValue: 'all' },
  cow_quantity: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
  buffalo_quantity: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
  note: { type: DataTypes.STRING(255), allowNull: true },
  status: { type: DataTypes.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'delivery_adjustments', timestamps: false });

module.exports = DeliveryAdjustment;
