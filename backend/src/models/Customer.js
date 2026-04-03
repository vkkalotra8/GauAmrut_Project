const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Customer = sequelize.define('Customer', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    unique: true,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  milkman_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'milkmen',
      key: 'id'
    }
  },
  full_name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  mobile_number: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  address: {
    type: DataTypes.STRING(255)
  },
  cow_rate: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: false,
    defaultValue: 0
  },
  buffalo_rate: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: false,
    defaultValue: 0
  },
  start_date: {
    type: DataTypes.DATE,
    allowNull: false
  },
  end_date: {
    type: DataTypes.DATE
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  is_removed: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  removed_at: {
    type: DataTypes.DATE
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
  tableName: 'customers',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['is_active', 'milkman_id'] },
    { fields: ['is_removed', 'milkman_id'] }
  ]
});

module.exports = Customer;
