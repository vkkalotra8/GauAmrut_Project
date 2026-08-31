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
    type: DataTypes.DATEONLY,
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
  fat_percentage: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true,
    validate: { min: 0, max: 20 }
  },
  snf: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true,
    validate: { min: 0, max: 15 }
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
  },
  deleted_at: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'milk_records',
  timestamps: false,
  defaultScope: {
    where: { deleted_at: null }
  },
  scopes: {
    withDeleted: {}
  },
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['customer_id'] },
    { fields: ['record_date'] },
    { fields: ['milkman_id', 'record_date'] },
    { fields: ['deleted_at'] }
  ]
});

module.exports = MilkRecord;
