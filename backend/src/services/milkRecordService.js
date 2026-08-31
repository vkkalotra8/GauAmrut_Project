const { MilkRecord, Customer, Milkman, Payment } = require('../models');
const { sequelize } = require('../config/database');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const { getMonthDateRange } = require('../utils/helpers');
const { Op, fn, col, where } = require('sequelize');
const { readThrough, invalidateMilkmanCache } = require('./cacheService');

const normalizeQuality = (value, label, maximum) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > maximum) {
    throw { statusCode: 400, message: `${label} must be between 0 and ${maximum}` };
  }
  return Number(parsed.toFixed(2));
};

/**
 * Batch Save Milk Records
 * Atomically create/update/remove records for multiple customers in a shift
 */
const saveBatchMilkRecords = async (milkmanId, batchData) => {
  const { record_date, shift, records } = batchData;
  if (!record_date || !shift || !Array.isArray(records)) {
    throw {
      statusCode: 400,
      message: 'record_date, shift, and records array are required'
    };
  }

  const transaction = await sequelize.transaction();
  const lockName = `delivery:${milkmanId}:${record_date}:${shift}`.slice(0, 64);
  try {
    const [lockRows] = await sequelize.query('SELECT GET_LOCK(:lockName, 10) AS acquired', { replacements: { lockName }, transaction });
    if (Number(lockRows?.[0]?.acquired) !== 1) throw { statusCode: 409, message: 'This delivery sheet is being saved by another request. Please retry.' };
    const customerIds = [...new Set(records.map((r) => r.customer_id).filter(Boolean))];
    const customers = await Customer.findAll({
      where: {
        id: customerIds,
        milkman_id: milkmanId,
        is_active: true
      },
      transaction,
      order: [['id', 'ASC']],
      lock: transaction.LOCK.UPDATE
    });
    const customerMap = new Map();
    customers.forEach((c) => customerMap.set(c.id, c));

    const existingRecords = await MilkRecord.findAll({
      where: {
        milkman_id: milkmanId,
        shift,
        [Op.and]: [where(fn('DATE', col('record_date')), record_date)]
      },
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    const existingRecordMap = new Map();
    existingRecords.forEach((r) => {
      existingRecordMap.set(`${r.customer_id}:${r.milk_type}`, r);
    });

    const savedRecords = [];
    const affectedCustomerIds = new Set();

    for (const item of records) {
      const { customer_id, milk_type, quantity_liters } = item;
      const customer = customerMap.get(customer_id);
      if (!customer) continue;

      const key = `${customer_id}:${milk_type}`;
      const existing = existingRecordMap.get(key);
      const qtyNum = parseFloat(quantity_liters);
      const fatPercentage = normalizeQuality(item.fat_percentage, 'FAT percentage', 20);
      const snf = normalizeQuality(item.snf, 'SNF', 15);

      if (!qtyNum || isNaN(qtyNum) || qtyNum <= 0) {
        if (existing) {
          await existing.update({ deleted_at: new Date(), updated_at: new Date() }, { transaction });
          affectedCustomerIds.add(customer_id);
        }
        continue;
      }

      const appliedRate = item.rate_per_liter
        ? parseFloat(item.rate_per_liter)
        : (milk_type === 'cow' ? parseFloat(customer.cow_rate || 0) : parseFloat(customer.buffalo_rate || 0));

      if (appliedRate <= 0) {
        throw {
          statusCode: 400,
          message: `Rate not configured for ${milk_type} milk for customer "${customer.full_name}"`
        };
      }

      const total_amount = parseFloat((qtyNum * appliedRate).toFixed(2));

      if (existing) {
        existing.quantity_liters = qtyNum;
        existing.rate_per_liter = appliedRate;
        existing.total_amount = total_amount;
        existing.fat_percentage = fatPercentage;
        existing.snf = snf;
        await existing.save({ transaction });
        savedRecords.push(existing);
      } else {
        const created = await MilkRecord.create(
          {
            milkman_id: milkmanId,
            customer_id,
            record_date,
            milk_type,
            shift,
            quantity_liters: qtyNum,
            fat_percentage: fatPercentage,
            snf,
            rate_per_liter: appliedRate,
            total_amount
          },
          { transaction }
        );
        savedRecords.push(created);
      }

      affectedCustomerIds.add(customer_id);
    }

    await sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction });
    await transaction.commit();
    await invalidateMilkmanCache(milkmanId, ['dashboard']);

    return {
      message: `Batch save completed: ${savedRecords.length} records processed successfully.`,
      data: {
        record_date,
        shift,
        total_saved: savedRecords.length,
        affected_customers: Array.from(affectedCustomerIds),
        records: savedRecords
      }
    };
  } catch (error) {
    if (!transaction.finished) {
      await sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName }, transaction }).catch(() => undefined);
    }
    await transaction.rollback();
    throw error;
  }
};

/**
 * Add Daily Milk Record
 */
const addMilkRecord = async (milkmanId, recordData) => {
  try {
    const { customer_id, record_date, milk_type, shift, quantity_liters, fat_percentage, snf } = recordData;

    // Validate customer belongs to milkman
    const customer = await Customer.findOne({
      where: {
        id: customer_id,
        milkman_id: milkmanId,
        is_active: true
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: 'Active customer not found for this milkman'
      };
    }

    // Enforce customer-specific rate based on milk type
    const appliedRate =
      milk_type === 'cow' ? parseFloat(customer.cow_rate || 0) : parseFloat(customer.buffalo_rate || 0);

    if (appliedRate <= 0) {
      throw {
        statusCode: 400,
        message: `Rate is not configured for ${milk_type} milk for this customer`
      };
    }

    // Calculate total amount
    const total_amount = parseFloat(quantity_liters) * appliedRate;

    // Create milk record
    const milkRecord = await MilkRecord.create({
      milkman_id: milkmanId,
      customer_id,
      record_date,
      milk_type,
      shift,
      quantity_liters,
      fat_percentage: normalizeQuality(fat_percentage, 'FAT percentage', 20),
      snf: normalizeQuality(snf, 'SNF', 15),
      rate_per_liter: appliedRate,
      total_amount
    });
    await invalidateMilkmanCache(milkmanId, ['dashboard']);

    return {
      message: SUCCESS_MESSAGES.CREATED_SUCCESSFULLY,
      data: milkRecord
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get Milk Records for a Customer
 */
const getCustomerMilkRecords = async (milkmanId, customerId, filters = {}) => {
  try {
    // Verify customer belongs to milkman
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    const whereClause = {
      milkman_id: milkmanId,
      customer_id: customerId
    };

    // Apply date range filter
    if (filters.start_date && filters.end_date) {
      whereClause.record_date = {
        [require('sequelize').Op.between]: [filters.start_date, filters.end_date]
      };
    }

    const records = await MilkRecord.findAll({
      where: whereClause,
      order: [['record_date', 'DESC']]
    });

    // Calculate totals
    const totalQuantity = records.reduce((sum, r) => sum + parseFloat(r.quantity_liters), 0);
    const totalAmount = records.reduce((sum, r) => sum + parseFloat(r.total_amount), 0);

    return {
      customer_name: customer.full_name,
      total_records: records.length,
      total_quantity_liters: totalQuantity.toFixed(2),
      total_amount: totalAmount.toFixed(2),
      records
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get Milk Records for Specific Date
 */
const getMilkRecordsByDate = async (milkmanId, recordDate, shift = null) => {
  try {
    return readThrough({
      milkmanId,
      type: 'dashboard',
      key: `records:${recordDate}:${shift || 'all'}`,
      loader: async () => {
    const whereClause = {
      milkman_id: milkmanId,
      [Op.and]: [where(fn('DATE', col('record_date')), recordDate)]
    };

    if (shift) {
      whereClause.shift = shift;
    }

    const records = await MilkRecord.findAll({
      where: whereClause,
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number']
        }
      ],
      order: [
        ['customer_id', 'ASC'],
        ['milk_type', 'ASC']
      ]
    });

    return records.map((record) => record.toJSON());
      }
    });
  } catch (error) {
    throw error;
  }
};

/**
 * Get Monthly Summary for Customer
 */
const getMonthlyMilkSummary = async (milkmanId, customerId, year, month) => {
  try {
    // Verify customer belongs to milkman
    const customer = await Customer.findOne({
      where: {
        id: customerId,
        milkman_id: milkmanId
      },
      include: [{ model: Milkman }]
    });

    if (!customer) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      };
    }

    // Get date range for month
    const { startDate, endDate } = getMonthDateRange(year, month);

    // Get all milk records for the month
    const records = await MilkRecord.findAll({
      where: {
        milkman_id: milkmanId,
        customer_id: customerId,
        record_date: {
          [require('sequelize').Op.between]: [startDate, endDate]
        }
      },
      order: [['record_date', 'ASC']]
    });

    // Calculate totals
    let totalQuantity = 0;
    let totalAmount = 0;
    const shiftBreakdown = { morning: 0, evening: 0 };
    const milkTypeBreakdown = { cow: 0, buffalo: 0 };

    records.forEach(record => {
      totalQuantity += parseFloat(record.quantity_liters);
      totalAmount += parseFloat(record.total_amount);
      shiftBreakdown[record.shift] += parseFloat(record.quantity_liters);
      milkTypeBreakdown[record.milk_type] += parseFloat(record.quantity_liters);
    });

    // Check if payment exists for this month
    const payment = await Payment.findOne({
      where: {
        milkman_id: milkmanId,
        customer_id: customerId,
        payment_month: `${year}-${String(month).padStart(2, '0')}-01`
      }
    });

    return {
      month_year: `${month}/${year}`,
      business_name: customer.Milkman.business_name,
      customer_name: customer.full_name,
      customer_mobile: customer.mobile_number,
      total_records: records.length,
      total_quantity_liters: parseFloat(totalQuantity.toFixed(2)),
      total_amount: parseFloat(totalAmount.toFixed(2)),
      shift_breakdown: {
        morning: parseFloat(shiftBreakdown.morning.toFixed(2)),
        evening: parseFloat(shiftBreakdown.evening.toFixed(2))
      },
      milk_type_breakdown: {
        cow: parseFloat(milkTypeBreakdown.cow.toFixed(2)),
        buffalo: parseFloat(milkTypeBreakdown.buffalo.toFixed(2))
      },
      payment_status: payment ? payment.payment_status : 'not_generated',
      records: records
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Update Milk Record
 */
const updateMilkRecord = async (milkmanId, recordId, updateData) => {
  try {
    const record = await MilkRecord.findOne({
      where: {
        id: recordId,
        milkman_id: milkmanId
      }
    });

    if (!record) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.RECORD_NOT_FOUND
      };
    }

    const { quantity_liters, rate_per_liter, milk_type, shift, fat_percentage, snf } = updateData;

    // Recalculate total if quantity or rate changed
    const updatedData = {};
    if (quantity_liters) updatedData.quantity_liters = quantity_liters;
    if (rate_per_liter) updatedData.rate_per_liter = rate_per_liter;
    if (milk_type) updatedData.milk_type = milk_type;
    if (shift) updatedData.shift = shift;
    if (fat_percentage !== undefined) updatedData.fat_percentage = normalizeQuality(fat_percentage, 'FAT percentage', 20);
    if (snf !== undefined) updatedData.snf = normalizeQuality(snf, 'SNF', 15);

    if (updatedData.quantity_liters || updatedData.rate_per_liter) {
      const qty = parseFloat(updatedData.quantity_liters || record.quantity_liters);
      const rate = parseFloat(updatedData.rate_per_liter || record.rate_per_liter);
      updatedData.total_amount = qty * rate;
    }

    const updatedRecord = await record.update(updatedData);
    await invalidateMilkmanCache(milkmanId, ['dashboard']);

    return {
      message: SUCCESS_MESSAGES.UPDATED_SUCCESSFULLY,
      data: updatedRecord
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Delete Milk Record
 */
const deleteMilkRecord = async (milkmanId, recordId) => {
  try {
    const record = await MilkRecord.findOne({
      where: {
        id: recordId,
        milkman_id: milkmanId
      }
    });

    if (!record) {
      throw {
        statusCode: 404,
        message: ERROR_MESSAGES.RECORD_NOT_FOUND
      };
    }

    await record.update({ deleted_at: new Date(), updated_at: new Date() });
    await invalidateMilkmanCache(milkmanId, ['dashboard']);

    return {
      message: SUCCESS_MESSAGES.DELETED_SUCCESSFULLY,
      data: null
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get Today's Milk Records for Milkman
 */
const getTodaysMilkRecords = async (milkmanId) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    return readThrough({
      milkmanId,
      type: 'dashboard',
      key: `today:${today}`,
      loader: async () => {
    const records = await MilkRecord.findAll({
      where: {
        milkman_id: milkmanId,
        [Op.and]: [where(fn('DATE', col('record_date')), today)]
      },
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number']
        }
      ],
      order: [['shift', 'ASC']]
    });

    return {
      date: today,
      total_records: records.length,
      records: records.map((record) => record.toJSON())
    };
      }
    });
  } catch (error) {
    throw error;
  }
};

module.exports = {
  saveBatchMilkRecords,
  addMilkRecord,
  getCustomerMilkRecords,
  getMilkRecordsByDate,
  getMonthlyMilkSummary,
  updateMilkRecord,
  deleteMilkRecord,
  getTodaysMilkRecords
};
