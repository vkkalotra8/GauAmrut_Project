const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const IdempotencyKey = sequelize.define('IdempotencyKey', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  owner_scope: { type: DataTypes.STRING(100), allowNull: false },
  idempotency_key: { type: DataTypes.STRING(100), allowNull: false },
  request_hash: { type: DataTypes.STRING(64), allowNull: false },
  status: { type: DataTypes.ENUM('processing', 'completed', 'failed'), allowNull: false, defaultValue: 'processing' },
  response_status: { type: DataTypes.INTEGER, allowNull: true },
  response_body: { type: DataTypes.JSON, allowNull: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  tableName: 'idempotency_keys', timestamps: false,
  indexes: [{ unique: true, fields: ['owner_scope', 'idempotency_key'] }, { fields: ['expires_at'] }]
});

module.exports = IdempotencyKey;
