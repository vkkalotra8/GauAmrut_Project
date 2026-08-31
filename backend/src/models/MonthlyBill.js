const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const MonthlyBill = sequelize.define('MonthlyBill', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  milkman_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' } },
  customer_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' } },
  billing_month: { type: DataTypes.DATEONLY, allowNull: false },
  opening_balance: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  milk_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  paid_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  closing_balance: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  generated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  tableName: 'monthly_bills',
  timestamps: false,
  indexes: [{ unique: true, fields: ['customer_id', 'billing_month'] }, { fields: ['milkman_id', 'billing_month'] }]
});

module.exports = MonthlyBill;
