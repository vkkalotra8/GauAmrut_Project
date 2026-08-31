const { Op } = require('sequelize');
const { DeliveryAdjustment } = require('../models');
const { invalidateMilkmanCache } = require('./cacheService');

const normalizeDate = (value) => String(value || '').slice(0, 10);

const validatePayload = (payload) => {
  const type = payload.adjustment_type;
  const startDate = normalizeDate(payload.start_date);
  const endDate = normalizeDate(payload.end_date || payload.start_date);
  const shift = payload.shift || 'all';
  const cowQuantity = Number(payload.cow_quantity || 0);
  const buffaloQuantity = Number(payload.buffalo_quantity || 0);

  if (!['vacation', 'extra'].includes(type) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw Object.assign(new Error('Type and valid start/end dates are required.'), { statusCode: 400 });
  }
  if (endDate < startDate) throw Object.assign(new Error('End date cannot be before start date.'), { statusCode: 400 });
  if (!['all', 'morning', 'evening'].includes(shift)) throw Object.assign(new Error('Invalid delivery shift.'), { statusCode: 400 });
  if (type === 'extra' && (startDate !== endDate || (cowQuantity <= 0 && buffaloQuantity <= 0))) {
    throw Object.assign(new Error('Extra milk must be a one-day request with a quantity greater than zero.'), { statusCode: 400 });
  }
  if (cowQuantity < 0 || buffaloQuantity < 0 || cowQuantity > 50 || buffaloQuantity > 50) {
    throw Object.assign(new Error('Milk quantities must be between 0 and 50 litres.'), { statusCode: 400 });
  }
  return { type, startDate, endDate, shift, cowQuantity, buffaloQuantity };
};

const listCustomerAdjustments = (customerId) => DeliveryAdjustment.findAll({
  where: { customer_id: customerId },
  order: [['start_date', 'DESC'], ['created_at', 'DESC']]
});

const createCustomerAdjustment = async (customer, payload) => {
  const values = validatePayload(payload);
  const adjustment = await DeliveryAdjustment.create({
    customer_id: customer.id,
    milkman_id: customer.milkman_id,
    adjustment_type: values.type,
    start_date: values.startDate,
    end_date: values.endDate,
    shift: values.shift,
    cow_quantity: values.type === 'extra' ? values.cowQuantity : 0,
    buffalo_quantity: values.type === 'extra' ? values.buffaloQuantity : 0,
    note: String(payload.note || '').trim().slice(0, 255) || null
  });
  await invalidateMilkmanCache(customer.milkman_id, ['customers']);
  return adjustment;
};

const cancelCustomerAdjustment = async (customerId, adjustmentId) => {
  const adjustment = await DeliveryAdjustment.findOne({ where: { id: adjustmentId, customer_id: customerId } });
  if (!adjustment) throw Object.assign(new Error('Schedule entry not found.'), { statusCode: 404 });
  await adjustment.update({ status: 'cancelled', updated_at: new Date() });
  await invalidateMilkmanCache(adjustment.milkman_id, ['customers']);
  return adjustment;
};

const getAdjustmentsForSheet = async (milkmanId, date, shift) => DeliveryAdjustment.findAll({
  where: {
    milkman_id: milkmanId,
    status: 'active',
    start_date: { [Op.lte]: date },
    end_date: { [Op.gte]: date },
    shift: { [Op.in]: ['all', shift] }
  }
});

module.exports = { listCustomerAdjustments, createCustomerAdjustment, cancelCustomerAdjustment, getAdjustmentsForSheet };
