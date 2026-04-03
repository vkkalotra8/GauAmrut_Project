const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { MILK_TYPES, SHIFTS } = require('../config/constants');

const MilkRecord = sequelize.define('MilkRecord', {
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
  record_date: {
    type: DataTypes.DATE,
    allowNull: false
  },
  milk_type: {
    type: DataTypes.ENUM(MILK_TYPES.COW, MILK_TYPES.BUFFALO),
    allowNull: false
  },
  shift: {
    type: DataTypes.ENUM(SHIFTS.MORNING, SHIFTS.EVENING),
    allowNull: false
  },
  quantity_liters: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false
  },
  rate_per_liter: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: false
  },
  total_amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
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
  tableName: 'milk_records',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['customer_id'] },
    { fields: ['record_date'] },
    { fields: ['milkman_id', 'record_date'] }
  ]
});

module.exports = MilkRecord;
