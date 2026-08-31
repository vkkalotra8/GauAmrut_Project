const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AdminSetting = sequelize.define('AdminSetting', {
  section: {
    type: DataTypes.STRING(50),
    primaryKey: true
  },
  settings_data: {
    type: DataTypes.JSON,
    allowNull: false
  },
  encrypted_data: {
    type: DataTypes.TEXT('long'),
    allowNull: true
  },
  version: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    defaultValue: 1
  }
}, {
  tableName: 'admin_settings',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = AdminSetting;
