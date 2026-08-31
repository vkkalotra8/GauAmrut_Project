const {
  saveBatchMilkRecords,
  addMilkRecord,
  getCustomerMilkRecords,
  getMilkRecordsByDate,
  getMonthlyMilkSummary,
  updateMilkRecord,
  deleteMilkRecord,
  getTodaysMilkRecords
} = require('../services/milkRecordService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES, NOTIFICATION_TYPES } = require('../config/constants');
const { Customer } = require('../models');
const { createNotification } = require('../services/notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');
const { executeIdempotent } = require('../services/idempotencyService');
const { queueDeliveryAlerts } = require('../services/whatsAppAlertService');

/**
 * Save Batch Milk Records Controller
 */
const saveBatchRecords = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const { record_date, shift, records } = req.body;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    if (!record_date || !shift || !Array.isArray(records)) {
      return res.status(400).json({
        success: false,
        message: 'record_date, shift, and records array are required'
      });
    }

    const execution = await executeIdempotent({
      scope: `delivery:${milkmanId}`,
      key: req.get('Idempotency-Key') || req.body.idempotency_key,
      payload: { record_date, shift, records },
      operation: async () => {
        const result = await saveBatchMilkRecords(milkmanId, { record_date, shift, records });
        return { status: 200, body: { success: true, message: result.message, data: result.data } };
      }
    });

    res.setHeader('Idempotency-Replayed', execution.replayed ? 'true' : 'false');
    res.status(execution.status).json(execution.body);
    const result = { data: execution.body.data };

    if (execution.replayed) {
      await queueDeliveryAlerts({
        milkmanId: parseInt(milkmanId, 10), recordDate: record_date, shift,
        records: result.data.records || [], requestKey: req.get('Idempotency-Key') || req.body.idempotency_key
      }).catch((error) => console.error('Delivery alert recovery failed:', error.message));
      return;
    }

    try {
      emitToMilkman(parseInt(milkmanId), 'tracking:milk_records_batch', {
        milkman_id: parseInt(milkmanId),
        record_date,
        shift,
        total_saved: result.data.total_saved
      });

      if (result.data.records?.length > 0) {
        for (const record of result.data.records) {
          emitToCustomer(record.customer_id, 'tracking:milk_record', {
            record_id: record.id,
            customer_id: record.customer_id,
            milkman_id: parseInt(milkmanId),
            record_date,
            quantity_liters: record.quantity_liters,
            total_amount: record.total_amount
          });
        }
        await queueDeliveryAlerts({
          milkmanId: parseInt(milkmanId, 10),
          recordDate: record_date,
          shift,
          records: result.data.records,
          requestKey: req.get('Idempotency-Key') || req.body.idempotency_key
        });
      }
    } catch (notifErr) {
      console.error('Batch realtime emit failed:', notifErr.message);
    }
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Add Milk Record Controller
 */
const addRecord = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const { customer_id, record_date, milk_type, shift, quantity_liters, fat_percentage, snf } = req.body;

    // Verify user is accessing their own records
    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    // Validate required fields
    if (!customer_id || !record_date || !milk_type || !shift || !quantity_liters) {
      return res.status(400).json({
        success: false,
        message: 'All fields (customer_id, record_date, milk_type, shift, quantity_liters) are required'
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(record_date) || Number.isNaN(Date.parse(`${record_date}T00:00:00Z`))) {
      return res.status(400).json({
        success: false,
        message: 'Record date must be a valid date in YYYY-MM-DD format'
      });
    }

    const result = await addMilkRecord(milkmanId, {
      customer_id,
      record_date,
      milk_type,
      shift,
      quantity_liters,
      fat_percentage,
      snf
    });

    res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });

    try {
      const customer = await Customer.findByPk(customer_id);
      if (customer?.user_id) {
        await createNotification({
          recipientUserId: customer.user_id,
          recipientRole: 'customer',
          notificationType: NOTIFICATION_TYPES.BILL_GENERATED,
          title: 'Milk record added',
          message: `A new milk record was added for ${record_date}.`,
          relatedEntityId: result.data.id
        });

        emitToCustomer(customer.id, 'tracking:milk_record', {
          record_id: result.data.id,
          customer_id: customer.id,
          milkman_id: parseInt(milkmanId),
          record_date,
          quantity_liters,
          total_amount: result.data.total_amount
        });
      }

      emitToMilkman(parseInt(milkmanId), 'tracking:milk_record', {
        record_id: result.data.id,
        customer_id,
        milkman_id: parseInt(milkmanId),
        record_date,
        quantity_liters,
        total_amount: result.data.total_amount
      });
      await queueDeliveryAlerts({
        milkmanId: parseInt(milkmanId, 10), recordDate: record_date, shift,
        records: [result.data], requestKey: `record-${result.data.id}`
      });
    } catch (notificationError) {
      console.error('Notification emit failed after addRecord:', notificationError.message);
    }
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Milk Records Controller
 */
const getCustomerRecords = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const customerId = req.params.customer_id;
    const { start_date, end_date } = req.query;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await getCustomerMilkRecords(milkmanId, customerId, {
      start_date,
      end_date
    });

    res.status(200).json({
      success: true,
      message: 'Customer milk records retrieved',
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Records by Date Controller
 */
const getRecordsByDate = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const { date, shift } = req.query;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date parameter is required'
      });
    }

    const records = await getMilkRecordsByDate(milkmanId, date, shift);

    res.status(200).json({
      success: true,
      message: 'Records retrieved for the date',
      data: {
        date,
        shift: shift || null,
        total_records: records.length,
        records
      }
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Today's Records Controller
 */
const getTodayRecords = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await getTodaysMilkRecords(milkmanId);

    res.status(200).json({
      success: true,
      message: "Today's records retrieved",
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Monthly Summary Controller
 */
const getMonthSummary = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const customerId = req.params.customer_id;
    const { year, month } = req.query;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    if (!year || !month) {
      return res.status(400).json({
        success: false,
        message: 'Year and month parameters are required'
      });
    }

    const result = await getMonthlyMilkSummary(milkmanId, customerId, year, month);

    res.status(200).json({
      success: true,
      message: 'Monthly summary retrieved',
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Update Milk Record Controller
 */
const updateRecord = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const recordId = req.params.record_id;
    const { quantity_liters, rate_per_liter, milk_type, shift, fat_percentage, snf } = req.body;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await updateMilkRecord(milkmanId, recordId, {
      quantity_liters,
      rate_per_liter,
      milk_type,
      shift,
      fat_percentage,
      snf
    });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Delete Milk Record Controller
 */
const deleteRecord = async (req, res) => {
  try {
    const milkmanId = req.params.milkman_id;
    const recordId = req.params.record_id;

    if (req.user.milkman_id !== parseInt(milkmanId)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await deleteMilkRecord(milkmanId, recordId);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

module.exports = {
  saveBatchRecords,
  addRecord,
  getCustomerRecords,
  getRecordsByDate,
  getTodayRecords,
  getMonthSummary,
  updateRecord,
  deleteRecord
};
