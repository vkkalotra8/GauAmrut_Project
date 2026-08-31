const crypto = require('crypto');
const { Op } = require('sequelize');
const { IdempotencyKey } = require('../models');

const stableValue = (value) => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') return Object.keys(value).sort().reduce((result, key) => {
    if (key !== 'idempotency_key') result[key] = stableValue(value[key]);
    return result;
  }, {});
  return value;
};
const hashRequest = (payload) => crypto.createHash('sha256').update(JSON.stringify(stableValue(payload))).digest('hex');

const executeIdempotent = async ({ scope, key, payload, operation }) => {
  if (!key || !/^[a-zA-Z0-9._:-]{8,100}$/.test(key)) {
    const error = new Error('A valid Idempotency-Key is required.');
    error.statusCode = 400;
    throw error;
  }
  const requestHash = hashRequest(payload);
  await IdempotencyKey.destroy({ where: { owner_scope: scope, expires_at: { [Op.lt]: new Date() } } });
  let receipt;
  try {
    receipt = await IdempotencyKey.create({
      owner_scope: scope,
      idempotency_key: key,
      request_hash: requestHash,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });
  } catch (error) {
    if (error.name !== 'SequelizeUniqueConstraintError') throw error;
    receipt = await IdempotencyKey.findOne({ where: { owner_scope: scope, idempotency_key: key } });
    if (!receipt || receipt.request_hash !== requestHash) {
      throw Object.assign(new Error('Idempotency key was already used with a different request.'), { statusCode: 409 });
    }
    if (receipt.status === 'completed') return { replayed: true, status: receipt.response_status, body: receipt.response_body };
    if (receipt.status === 'processing' && new Date(receipt.updated_at).getTime() > Date.now() - 10 * 60 * 1000) {
      throw Object.assign(new Error('This request is already being processed.'), { statusCode: 409 });
    }
    await receipt.update({ status: 'processing', updated_at: new Date() });
  }

  try {
    const result = await operation();
    await receipt.update({ status: 'completed', response_status: result.status, response_body: result.body, updated_at: new Date() });
    return { replayed: false, ...result };
  } catch (error) {
    await receipt.update({ status: 'failed', updated_at: new Date() }).catch(() => undefined);
    throw error;
  }
};

module.exports = { executeIdempotent, hashRequest };
