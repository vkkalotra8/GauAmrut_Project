const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { PRODUCT_TYPES } = require('../config/constants');

const Product = sequelize.define('Product', {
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
  product_name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  product_type: {
    type: DataTypes.ENUM(
      PRODUCT_TYPES.GHEE,
      PRODUCT_TYPES.CHHASS,
      PRODUCT_TYPES.DAHI,
      PRODUCT_TYPES.BUTTER,
      PRODUCT_TYPES.PANEER,
      PRODUCT_TYPES.OTHER
    ),
    allowNull: false
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  unit: {
    type: DataTypes.STRING(50)
  },
  description: {
    type: DataTypes.STRING(255)
  },
  is_available: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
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
  tableName: 'products',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['is_available'] }
  ]
});

module.exports = Product;
