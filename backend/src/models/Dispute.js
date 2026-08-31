const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { DISPUTE_STATUS, DISPUTE_TYPES } = require('../config/constants');

const Dispute = sequelize.define('Dispute', {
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
  milkman_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'milkmen',
      key: 'id'
    }
  },
  milk_record_id: {
    type: DataTypes.INTEGER,
    references: {
      model: 'milk_records',
      key: 'id'
    }
  },
  dispute_type: {
    type: DataTypes.ENUM(
      DISPUTE_TYPES.QUANTITY_MISMATCH,
      DISPUTE_TYPES.QUALITY_ISSUE,
      DISPUTE_TYPES.BILLING_ERROR,
      DISPUTE_TYPES.OTHER
    ),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM(
      DISPUTE_STATUS.OPEN,
      DISPUTE_STATUS.UNDER_REVIEW,
      DISPUTE_STATUS.RESOLVED,
      DISPUTE_STATUS.CANCELLED
    ),
    defaultValue: DISPUTE_STATUS.OPEN
  },
  resolution_notes: {
    type: DataTypes.STRING(255)
  },
  priority: {
    type: DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
    allowNull: false,
    defaultValue: 'normal'
  },
  assigned_admin_id: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  escalated: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  resolved_at: {
    type: DataTypes.DATE,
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
  tableName: 'disputes',
  timestamps: false,
  indexes: [
    { fields: ['milkman_id'] },
    { fields: ['status'] }
  ]
});

module.exports = Dispute;
