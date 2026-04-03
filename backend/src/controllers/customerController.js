const { MilkRecord, Payment, Product, ProductOrder, Dispute, Milkman, User } = require('../models');
const { ERROR_MESSAGES } = require('../config/constants');
const { Op, fn, col, where } = require('sequelize');

/**
 * Get Customer Dashboard Statistics
 */
const getDashboardStats = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;

    const now = new Date();
    const pad = (num) => String(num).padStart(2, '0');
    const startOfMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const endOfMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const endOfMonth = `${endOfMonthDate.getFullYear()}-${pad(endOfMonthDate.getMonth() + 1)}-${pad(endOfMonthDate.getDate())}`;

    const [monthRecords, monthPayments, ordersCount, milkman] = await Promise.all([
      MilkRecord.findAll({
        where: {
          milkman_id: milkmanId,
          customer_id: customerId,
          record_date: { [Op.between]: [startOfMonth, endOfMonth] }
        }
      }),
      Payment.findAll({
        where: {
          milkman_id: milkmanId,
          customer_id: customerId,
          [Op.and]: [
            where(fn('MONTH', col('payment_month')), now.getMonth() + 1),
            where(fn('YEAR', col('payment_month')), now.getFullYear())
          ]
        }
      }),
      ProductOrder.count({
        where: { customer_id: customerId }
      }),
      Milkman.findByPk(milkmanId, {
        include: [
          {
            model: User,
            attributes: ['email']
          }
        ]
      })
    ]);

    const getDateKeyInIST = (dateValue) => {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date(dateValue));
      const day = parts.find((p) => p.type === 'day')?.value;
      const month = parts.find((p) => p.type === 'month')?.value;
      const year = parts.find((p) => p.type === 'year')?.value;
      return `${year}-${month}-${day}`;
    };

    const todayKeyIST = getDateKeyInIST(now);
    const todayDelivery = monthRecords
      .filter((record) => getDateKeyInIST(record.record_date) === todayKeyIST)
      .reduce((sum, r) => sum + parseFloat(r.quantity_liters || 0), 0);
    const monthDelivery = monthRecords.reduce((sum, r) => sum + parseFloat(r.quantity_liters || 0), 0);
    const monthAmount = monthRecords.reduce((sum, r) => sum + parseFloat(r.total_amount || 0), 0);

    const paidAmount = monthPayments.reduce((sum, p) => sum + parseFloat(p.paid_amount || 0), 0);
    const pendingAmount = monthPayments.reduce(
      (sum, p) => sum + Math.max(0, parseFloat(p.total_amount || 0) - parseFloat(p.paid_amount || 0)),
      0
    );

    res.status(200).json({
      success: true,
      data: {
        deliveries: {
          today: parseFloat(todayDelivery.toFixed(2)),
          thisMonth: parseFloat(monthDelivery.toFixed(2))
        },
        payments: {
          thisMonth: parseFloat(monthAmount.toFixed(2)),
          paid: parseFloat(paidAmount.toFixed(2)),
          pending: parseFloat(pendingAmount.toFixed(2))
        },
        orders: {
          total: ordersCount || 0
        },
        milkman: milkman
          ? {
              id: milkman.id,
              full_name: milkman.full_name,
              business_name: milkman.business_name,
              milkman_code: milkman.milkman_code,
              mobile_number: milkman.mobile_number,
              email: milkman.User?.email || null
            }
          : null
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Delivery Records
 */
const getDeliveryRecords = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const { start_date, end_date, page = 1, limit = 50 } = req.query;

    const whereClause = {
      milkman_id: milkmanId,
      customer_id: customerId
    };

    if (start_date || end_date) {
      whereClause.record_date = {};
      if (start_date) whereClause.record_date[Op.gte] = new Date(start_date);
      if (end_date) whereClause.record_date[Op.lte] = new Date(end_date);
    }

    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10);
    const offset = (parsedPage - 1) * parsedLimit;

    const [recordsResult, summaryRows] = await Promise.all([
      MilkRecord.findAndCountAll({
        where: whereClause,
        order: [['record_date', 'DESC'], ['shift', 'DESC']],
        limit: parsedLimit,
        offset
      }),
      MilkRecord.findAll({
        where: whereClause,
        attributes: ['record_date', 'quantity_liters', 'total_amount'],
        raw: true
      })
    ]);

    const { count, rows: records } = recordsResult;
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const summary = summaryRows.reduce(
      (acc, record) => {
        const quantity = parseFloat(record.quantity_liters || 0);
        const amount = parseFloat(record.total_amount || 0);

        acc.total_quantity += quantity;
        acc.total_amount += amount;
        if (String(record.record_date || '').startsWith(currentMonthKey)) {
          acc.current_month_quantity += quantity;
        }
        return acc;
      },
      {
        total_records: count,
        total_quantity: 0,
        total_amount: 0,
        current_month_quantity: 0
      }
    );

    res.status(200).json({
      success: true,
      data: {
        records,
        summary: {
          total_records: summary.total_records,
          total_quantity: parseFloat(summary.total_quantity.toFixed(2)),
          total_amount: parseFloat(summary.total_amount.toFixed(2)),
          current_month_quantity: parseFloat(summary.current_month_quantity.toFixed(2))
        },
        pagination: {
          total: count,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(count / parsedLimit)
        }
      }
    });
  } catch (error) {
    console.error('Get delivery records error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Payments
 */
const getPayments = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const { status, page = 1, limit = 50 } = req.query;

    const whereClause = {
      milkman_id: milkmanId,
      customer_id: customerId
    };

    if (status) whereClause.payment_status = status;

    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10);
    const offset = (parsedPage - 1) * parsedLimit;

    const [paymentsResult, summaryRows] = await Promise.all([
      Payment.findAndCountAll({
        where: whereClause,
        order: [['payment_date', 'DESC'], ['created_at', 'DESC']],
        limit: parsedLimit,
        offset
      }),
      Payment.findAll({
        where: whereClause,
        attributes: ['payment_month', 'total_amount', 'paid_amount'],
        raw: true
      })
    ]);

    const { count, rows: payments } = paymentsResult;
    const summary = summaryRows.reduce(
      (acc, payment) => {
        const totalAmount = parseFloat(payment.total_amount || 0);
        const paidAmount = parseFloat(payment.paid_amount || 0);
        const pendingAmount = Math.max(0, totalAmount - paidAmount);
        const paymentMonth = payment.payment_month
          ? new Date(payment.payment_month).toISOString().slice(0, 7)
          : null;

        acc.total_paid += paidAmount;
        acc.pending_balance += pendingAmount;
        if (pendingAmount > 0 && paymentMonth) {
          acc.month_keys.add(paymentMonth);
        }
        return acc;
      },
      {
        total_paid: 0,
        pending_balance: 0,
        month_keys: new Set()
      }
    );

    res.status(200).json({
      success: true,
      data: {
        payments,
        summary: {
          total_paid: parseFloat(summary.total_paid.toFixed(2)),
          pending_balance: parseFloat(summary.pending_balance.toFixed(2)),
          months_with_balance: summary.month_keys.size
        },
        pagination: {
          total: count,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(count / parsedLimit)
        }
      }
    });
  } catch (error) {
    console.error('Get payments error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Available Products
 */
const getProducts = async (req, res) => {
  try {
    const milkmanId = req.customer.milkman_id;

    const products = await Product.findAll({
      where: {
        milkman_id: milkmanId,
        is_available: true
      },
      order: [['product_name', 'ASC']]
    });

    res.status(200).json({
      success: true,
      data: { products }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Product Orders
 */
const getOrders = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const { status, page = 1, limit = 50 } = req.query;

    const whereClause = { customer_id: customerId };
    if (status) whereClause.order_status = status;

    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10);
    const offset = (parsedPage - 1) * parsedLimit;

    const { count, rows: orders } = await ProductOrder.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Product,
          attributes: ['id', 'product_name', 'product_type', 'price', 'unit'],
          required: false
        }
      ],
      order: [['created_at', 'DESC']],
      limit: parsedLimit,
      offset
    });

    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          total: count,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(count / parsedLimit)
        }
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Create Product Order
 */
const createOrder = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const { product_id, quantity, delivery_date, delivery_address } = req.body;

    if (!product_id || !quantity) {
      return res.status(400).json({
        success: false,
        message: 'Product ID and quantity are required'
      });
    }

    const parsedQuantity = parseInt(quantity, 10);
    if (Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be greater than 0'
      });
    }

    const product = await Product.findOne({
      where: {
        id: product_id,
        milkman_id: milkmanId,
        is_available: true
      }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or not available'
      });
    }

    const unitPrice = parseFloat(product.price || 0);
    const totalPrice = unitPrice * parsedQuantity;

    const order = await ProductOrder.create({
      customer_id: customerId,
      product_id: product.id,
      quantity: parsedQuantity,
      unit_price: unitPrice,
      total_price: parseFloat(totalPrice.toFixed(2)),
      order_status: 'pending',
      delivery_date: delivery_date ? new Date(delivery_date) : null,
      delivery_address: delivery_address ? String(delivery_address).trim() : null,
      delivery_stage: null
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: { order }
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Cancel Customer Product Order
 */
const cancelOrder = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const orderId = parseInt(req.params.order_id, 10);

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: 'Valid order ID is required'
      });
    }

    const order = await ProductOrder.findOne({
      where: { id: orderId, customer_id: customerId }
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.order_status === 'delivered' || order.order_status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Only pending/in-progress orders can be cancelled'
      });
    }

    await order.update({
      order_status: 'cancelled',
      delivery_stage: 'cancelled'
    });

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: { order }
    });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Disputes
 */
const getDisputes = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const { status, page = 1, limit = 50 } = req.query;

    const whereClause = {
      milkman_id: milkmanId,
      customer_id: customerId
    };
    if (status) whereClause.status = status;

    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10);
    const offset = (parsedPage - 1) * parsedLimit;

    const { count, rows: disputes } = await Dispute.findAndCountAll({
      where: whereClause,
      order: [['created_at', 'DESC']],
      limit: parsedLimit,
      offset
    });

    res.status(200).json({
      success: true,
      data: {
        disputes,
        pagination: {
          total: count,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(count / parsedLimit)
        }
      }
    });
  } catch (error) {
    console.error('Get disputes error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Create Dispute
 */
const createDispute = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const { dispute_type, description, dispute_description, related_record_id } = req.body;
    const resolvedDescription = description || dispute_description;
    const disputeTypeMap = {
      quantity_mismatch: 'quantity_mismatch',
      quality_issue: 'quality_issue',
      billing_error: 'billing_error',
      wrong_item_delivered: 'other',
      delivery_delay: 'other',
      other: 'other',
      'short delivery': 'quantity_mismatch',
      'quality issue': 'quality_issue',
      'payment error': 'billing_error',
      'wrong item': 'other',
      'wrong item delivered': 'other',
      'delivery delay': 'other'
    };
    const normalizedDisputeType = disputeTypeMap[String(dispute_type || '').trim().toLowerCase()];

    if (!normalizedDisputeType || !resolvedDescription) {
      return res.status(400).json({
        success: false,
        message: 'Valid dispute type and description are required'
      });
    }

    const dispute = await Dispute.create({
      milkman_id: milkmanId,
      customer_id: customerId,
      dispute_type: normalizedDisputeType,
      description: resolvedDescription,
      milk_record_id: related_record_id ? parseInt(related_record_id, 10) : null,
      status: 'open'
    });

    res.status(201).json({
      success: true,
      message: 'Dispute raised successfully',
      data: { dispute }
    });
  } catch (error) {
    console.error('Create dispute error:', error);
    if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeDatabaseError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid dispute data'
      });
    }
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Post Customer Reply on Dispute
 */
const postDisputeReply = async (req, res) => {
  try {
    const customerId = req.customer.id;
    const milkmanId = req.customer.milkman_id;
    const disputeId = Number.parseInt(req.params.dispute_id, 10);
    const rawReply = String(req.body.reply || '').trim();

    if (!disputeId || !rawReply) {
      return res.status(400).json({
        success: false,
        message: 'Reply is required'
      });
    }

    const dispute = await Dispute.findOne({
      where: {
        id: disputeId,
        customer_id: customerId,
        milkman_id: milkmanId
      }
    });

    if (!dispute) {
      return res.status(404).json({
        success: false,
        message: 'Dispute not found'
      });
    }

    // Keep latest messages within DB column limit.
    const previousNotes = String(dispute.resolution_notes || '').trim();
    const combinedNotes = previousNotes ? `${previousNotes}\n${rawReply}` : rawReply;
    const nextResolutionNotes = combinedNotes.slice(-255);

    const updatedDispute = await dispute.update({
      resolution_notes: nextResolutionNotes
    });

    res.status(200).json({
      success: true,
      message: 'Reply posted successfully',
      data: { dispute: updatedDispute }
    });
  } catch (error) {
    console.error('Post dispute reply error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Get Customer Profile
 */
const getProfile = async (req, res) => {
  try {
    const customer = req.customer;
    const milkman = await Milkman.findByPk(customer.milkman_id, {
      include: [
        {
          model: User,
          attributes: ['email']
        }
      ]
    });

    const payload = {
      id: customer.id,
      full_name: customer.full_name,
      mobile_number: customer.mobile_number,
      address: customer.address,
      start_date: customer.start_date,
      is_active: customer.is_active,
      created_at: customer.created_at,
      milkman: milkman
        ? {
            id: milkman.id,
            full_name: milkman.full_name,
            business_name: milkman.business_name,
            milkman_code: milkman.milkman_code,
            mobile_number: milkman.mobile_number,
            email: milkman.User?.email || null
          }
        : null
    };

    res.status(200).json({
      success: true,
      data: {
        profile: payload,
        customer: payload
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * Update Customer Profile
 */
const updateProfile = async (req, res) => {
  try {
    const customer = req.customer;
    const { mobile_number, address } = req.body;

    const updateData = {};
    if (mobile_number) updateData.mobile_number = mobile_number;
    if (address) updateData.address = address;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    await customer.update(updateData);

    const milkman = await Milkman.findByPk(customer.milkman_id, {
      include: [
        {
          model: User,
          attributes: ['email']
        }
      ]
    });

    const payload = {
      id: customer.id,
      full_name: customer.full_name,
      mobile_number: customer.mobile_number,
      address: customer.address,
      start_date: customer.start_date,
      is_active: customer.is_active,
      created_at: customer.created_at,
      milkman: milkman
        ? {
            id: milkman.id,
            full_name: milkman.full_name,
            business_name: milkman.business_name,
            milkman_code: milkman.milkman_code,
            mobile_number: milkman.mobile_number,
            email: milkman.User?.email || null
          }
        : null
    };

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile: payload,
        customer: payload
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

module.exports = {
  getDashboardStats,
  getDeliveryRecords,
  getPayments,
  getProducts,
  getOrders,
  createOrder,
  cancelOrder,
  getDisputes,
  createDispute,
  postDisputeReply,
  getProfile,
  updateProfile
};
