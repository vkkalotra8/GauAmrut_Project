const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { PAYMENT_STATUS } = require('../config/constants');

const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  milkman_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'milkmen',
      key: 'id'
    }
  },
  customer_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'customers',
      key: 'id'
    }
  },
  payment_month: {
    type: DataTypes.DATE,
    allowNull: false
  },
  total_amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  paid_amount: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0
  },
  payment_status: {
    type: DataTypes.ENUM(PAYMENT_STATUS.PENDING, PAYMENT_STATUS.PARTIAL, PAYMENT_STATUS.PAID),
    defaultValue: PAYMENT_STATUS.PENDING
  },
  payment_method: {
    type: DataTypes.ENUM('cash', 'online', 'other')
  },
  payment_date: {
    type: DataTypes.DATE
  },
  notes: {
    type: DataTypes.STRING(255)
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  updated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'payments',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['customer_id'] },
    { fields: ['payment_status'] }
  ]
});

module.exports = Payment;
