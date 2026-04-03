const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { ORDER_STATUS } = require('../config/constants');

const ProductOrder = sequelize.define('ProductOrder', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  customer_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'customers',
      key: 'id'
    }
  },
  product_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'products',
      key: 'id'
    }
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  unit_price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  total_price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  order_status: {
    type: DataTypes.ENUM(
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.DELIVERED,
      ORDER_STATUS.CANCELLED
    ),
    defaultValue: ORDER_STATUS.PENDING
  },
  delivery_date: {
    type: DataTypes.DATE
  },
  delivery_address: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  delivery_stage: {
    type: DataTypes.STRING(50),
    allowNull: true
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
  tableName: 'product_orders',
  timestamps: false,
  indexes: [
    { fields: ['customer_id'] },
    { fields: ['order_status'] }
  ]
});

module.exports = ProductOrder;
