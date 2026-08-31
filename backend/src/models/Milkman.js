const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { SUBSCRIPTION_STATUS } = require('../config/constants');

const Milkman = sequelize.define('Milkman', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    unique: true,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  full_name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  mobile_number: {
    type: DataTypes.STRING(20),
    unique: true,
    allowNull: false
  },
  business_name: {
    type: DataTypes.STRING(150),
    allowNull: false
  },
  upi_id: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  milkman_code: {
    type: DataTypes.STRING(10),
    unique: true,
    allowNull: false
  },
  is_verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  subscription_status: {
    type: DataTypes.ENUM(SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.INACTIVE, SUBSCRIPTION_STATUS.EXPIRED),
    defaultValue: SUBSCRIPTION_STATUS.ACTIVE
  },
  subscription_plan: {
    type: DataTypes.INTEGER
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
  tableName: 'milkmen',
  timestamps: false,
  indexes: [
    { fields: ['milkman_code'] },
    { fields: ['business_name'] },
    { fields: ['mobile_number'] },
    { fields: ['subscription_status'] }
  ]
});

module.exports = Milkman;
