const { MilkRecord, Payment, Product, ProductOrder, Dispute, Milkman, User, Customer } = require('../models');
const { ERROR_MESSAGES, NOTIFICATION_TYPES } = require('../config/constants');
const { createNotification } = require('../services/notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');
const { syncPaymentLedger } = require('../services/paymentService');
const { createCustomerPaymentRequest, getCustomerRequestList } = require('../services/paymentRequestService');
const {
  listCustomerAdjustments,
  createCustomerAdjustment,
  cancelCustomerAdjustment
} = require('../services/deliveryAdjustmentService');
const { executeIdempotent } = require('../services/idempotencyService');
const { Op, fn, col, where } = require('sequelize');
const {
  addDetailsGrid, addDocumentHeader, addSectionTitle, addSummaryCards, addTable,
  buildPdfFileName, createPdf, finalizePdf
} = require('../utils/pdfDocument');

const toNumber = (value) => Number.parseFloat(value || 0);
const formatCurrency = (value) => `Rs ${toNumber(value).toFixed(2)}`;
const formatDate = (value) => {
  if (!value) return 'N/A';
  return new Date(value).toLocaleDateString('en-IN');
};

const sendError = (res, error, fallback = 'Something went wrong') =>
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || fallback
  });

const buildPagination = (count, page, limit) => ({
  total: count,
  page,
  limit,
  totalPages: Math.ceil(count / limit)
});

/** Calendar YYYY-MM in Asia/Kolkata (aligned with dashboard milk totals). */
const getCalendarMonthKeyIST = (dateValue) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date(dateValue));
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  return y && m ? `${y}-${m}` : '';
};

const getPaymentSummary = (payments = []) => {
  const summary = payments.reduce(
    (acc, payment) => {
      const totalAmount = toNumber(payment.total_amount);
      const paidAmount = toNumber(payment.paid_amount);
      const pendingAmount = Math.max(0, totalAmount - paidAmount);
      const paymentMonth = payment.payment_month
        ? new Date(payment.payment_month).toISOString().slice(0, 7)
        : null;

      acc.total_paid += paidAmount;
      acc.pending_balance += pendingAmount;
      acc.total_due += totalAmount;
      if (pendingAmount > 0 && paymentMonth) {
        acc.month_keys.add(paymentMonth);
      }
      return acc;
    },
    {
      total_paid: 0,
      pending_balance: 0,
      total_due: 0,
      month_keys: new Set()
    }
  );

  return summary;
};

const getCustomerPaymentDocumentData = async (customer) => {
  await syncPaymentLedger({ milkmanId: customer.milkman_id, customerId: customer.id });

  const [payments, milkman, customerUser] = await Promise.all([
    Payment.findAll({
      where: {
        milkman_id: customer.milkman_id,
        customer_id: customer.id
      },
      order: [['payment_month', 'DESC'], ['payment_date', 'DESC'], ['created_at', 'DESC']]
    }),
    Milkman.findByPk(customer.milkman_id, {
      include: [{ model: User, attributes: ['id', 'email'] }]
    }),
    customer.user_id ? User.findByPk(customer.user_id, { attributes: ['email'] }) : null
  ]);

  return {
    payments,
    milkman,
    summary: getPaymentSummary(payments),
    customerProfile: { ...customer.get({ plain: true }), email: customerUser?.email }
  };
};

const getCustomerRecordDocumentData = async (customer, filters = {}) => {
  const whereClause = {
    milkman_id: customer.milkman_id,
    customer_id: customer.id
  };

  if (filters.start_date || filters.end_date) {
    whereClause.record_date = {};
    if (filters.start_date) whereClause.record_date[Op.gte] = filters.start_date;
    if (filters.end_date) whereClause.record_date[Op.lte] = filters.end_date;
  }

  const [records, milkman, customerUser] = await Promise.all([
    MilkRecord.findAll({
      where: whereClause,
      order: [['record_date', 'DESC'], ['shift', 'DESC']]
    }),
    Milkman.findByPk(customer.milkman_id, {
      include: [{ model: User, attributes: ['id', 'email'] }]
    }),
    customer.user_id ? User.findByPk(customer.user_id, { attributes: ['email'] }) : null
  ]);

  const nowMonthKeyIST = getCalendarMonthKeyIST(new Date());
  const summary = records.reduce(
    (acc, record) => {
      const quantity = toNumber(record.quantity_liters);
      const amount = toNumber(record.total_amount);

      acc.total_records += 1;
      acc.total_quantity += quantity;
      acc.total_amount += amount;
      if (getCalendarMonthKeyIST(record.record_date) === nowMonthKeyIST) {
        acc.current_month_quantity += quantity;
        acc.current_month_amount += amount;
      }
      return acc;
    },
    {
      total_records: 0,
      total_quantity: 0,
      total_amount: 0,
      current_month_quantity: 0,
      current_month_amount: 0
    }
  );

  return { records, milkman, summary, customerProfile: { ...customer.get({ plain: true }), email: customerUser?.email } };
};

const createCustomerPaymentRequestResult = async (customer, payload = {}) => {
  const request = await createCustomerPaymentRequest(customer, payload);
  const requests = await getCustomerRequestList(customer);
  return {
    request,
    requests
  };
};

const getDashboardStats = async (req, res) => {
  try {
    const customer = req.customer;
    const customerId = customer.id;
    const milkmanId = customer.milkman_id;
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    await syncPaymentLedger({ milkmanId, customerId });

    const [monthRecords, allPayments, ordersCount, disputesCount, milkman, lifetimeQty, lifetimeAmt] =
      await Promise.all([
        MilkRecord.findAll({
          where: {
            milkman_id: milkmanId,
            customer_id: customerId,
            [Op.and]: [
              where(fn('MONTH', col('record_date')), currentMonth),
              where(fn('YEAR', col('record_date')), currentYear)
            ]
          },
          order: [['record_date', 'DESC']]
        }),
        Payment.findAll({
          where: {
            milkman_id: milkmanId,
            customer_id: customerId
          },
          order: [['payment_month', 'DESC'], ['payment_date', 'DESC'], ['created_at', 'DESC']]
        }),
        ProductOrder.count({ where: { customer_id: customerId } }),
        Dispute.count({ where: { customer_id: customerId } }),
        Milkman.findByPk(milkmanId, {
          include: [{ model: User, attributes: ['id', 'email'] }]
        }),
        MilkRecord.sum('quantity_liters', {
          where: { milkman_id: milkmanId, customer_id: customerId }
        }),
        MilkRecord.sum('total_amount', {
          where: { milkman_id: milkmanId, customer_id: customerId }
        })
      ]);

    const ledgerSummary = getPaymentSummary(allPayments);

    const totalQuantity = monthRecords.reduce((sum, record) => sum + toNumber(record.quantity_liters), 0);
    const totalAmount = monthRecords.reduce((sum, record) => sum + toNumber(record.total_amount), 0);
    const getDateKeyInIST = (dateValue) => {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date(dateValue));
      const year = parts.find((part) => part.type === 'year')?.value;
      const month = parts.find((part) => part.type === 'month')?.value;
      const day = parts.find((part) => part.type === 'day')?.value;
      return `${year}-${month}-${day}`;
    };
    const todayKey = getDateKeyInIST(new Date());
    const todayDelivery = monthRecords.reduce((sum, record) => {
      return getDateKeyInIST(record.record_date) === todayKey
        ? sum + toNumber(record.quantity_liters)
        : sum;
    }, 0);
    res.json({
      success: true,
      data: {
        deliveries: {
          today: Number(todayDelivery.toFixed(2)),
          thisMonth: Number(totalQuantity.toFixed(2)),
          lifetimeQuantity: Number(toNumber(lifetimeQty).toFixed(2)),
          lifetimeAmount: Number(toNumber(lifetimeAmt).toFixed(2))
        },
        milk: {
          current_month_quantity: Number(totalQuantity.toFixed(2)),
          current_month_amount: Number(totalAmount.toFixed(2)),
          total_records: monthRecords.length,
          recent_records: monthRecords.slice(0, 5)
        },
        payments: {
          thisMonth: Number(totalAmount.toFixed(2)),
          pending: Number(ledgerSummary.pending_balance.toFixed(2)),
          total_paid: Number(ledgerSummary.total_paid.toFixed(2)),
          total_due: Number(ledgerSummary.total_due.toFixed(2)),
          pending_balance: Number(ledgerSummary.pending_balance.toFixed(2)),
          months_with_balance: ledgerSummary.month_keys.size,
          recent_payments: allPayments.slice(0, 5)
        },
        orders: {
          total: ordersCount
        },
        disputes: {
          total: disputesCount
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
    return sendError(res, error, ERROR_MESSAGES?.SERVER_ERROR);
  }
};

const getDeliveryRecords = async (req, res) => {
  try {
    const customer = req.customer;
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Number.parseInt(req.query.limit || '10', 10));
    const offset = (page - 1) * limit;

    const whereClause = {
      milkman_id: customer.milkman_id,
      customer_id: customer.id
    };

    if (req.query.start_date || req.query.end_date) {
      whereClause.record_date = {};
      if (req.query.start_date) whereClause.record_date[Op.gte] = req.query.start_date;
      if (req.query.end_date) whereClause.record_date[Op.lte] = req.query.end_date;
    }

    const [count, records, fullData] = await Promise.all([
      MilkRecord.count({ where: whereClause }),
      MilkRecord.findAll({
        where: whereClause,
        order: [['record_date', 'DESC'], ['shift', 'DESC']],
        offset,
        limit
      }),
      getCustomerRecordDocumentData(customer, {
        start_date: req.query.start_date,
        end_date: req.query.end_date
      })
    ]);

    res.json({
      success: true,
      data: {
        records,
        summary: {
          total_records: fullData.summary.total_records,
          total_quantity: Number(fullData.summary.total_quantity.toFixed(2)),
          total_amount: Number(fullData.summary.total_amount.toFixed(2)),
          current_month_quantity: Number(fullData.summary.current_month_quantity.toFixed(2)),
          current_month_amount: Number(fullData.summary.current_month_amount.toFixed(2))
        },
        pagination: buildPagination(count, page, limit)
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch delivery records');
  }
};

const exportRecordsPdf = async (req, res) => {
  try {
    const customer = req.customer;
    const { records, milkman, summary, customerProfile } = await getCustomerRecordDocumentData(customer, {
      start_date: req.query.start_date,
      end_date: req.query.end_date
    });

    const doc = createPdf();
    const milkmanProfile = { ...milkman?.get({ plain: true }), email: milkman?.User?.email };
    const period = req.query.start_date || req.query.end_date
      ? `${formatDate(req.query.start_date)} to ${formatDate(req.query.end_date)}`
      : `Generated ${new Date().toLocaleString('en-IN')}`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${buildPdfFileName(customer.full_name, 'Delivery Statement')}"`);
    doc.pipe(res);
    addDocumentHeader(doc, { title: 'Customer Delivery Statement', period, milkman: milkmanProfile, customer: customerProfile });
    addSectionTitle(doc, 'Delivery Summary');
    addSummaryCards(doc, [
      { label: 'Records', value: summary.total_records }, { label: 'Quantity', value: `${summary.total_quantity.toFixed(2)} L` },
      { label: 'Total Amount', value: formatCurrency(summary.total_amount) }, { label: 'Current Month', value: formatCurrency(summary.current_month_amount) }
    ]);
    addSectionTitle(doc, 'Complete Delivery Details');
    addTable(doc, {
      columns: [
        { key: 'date', label: 'Date', width: 60 }, { key: 'shift', label: 'Shift', width: 42 }, { key: 'type', label: 'Milk', width: 48 },
        { key: 'qty', label: 'Qty', width: 44, align: 'right' }, { key: 'fat', label: 'FAT', width: 38, align: 'right' }, { key: 'snf', label: 'SNF', width: 38, align: 'right' },
        { key: 'rate', label: 'Rate', width: 52, align: 'right' }, { key: 'amount', label: 'Amount', width: 58, align: 'right' }, { key: 'notes', label: 'Notes', width: 131 }
      ],
      rows: records.map((record) => ({
        date: formatDate(record.record_date), shift: record.shift, type: record.milk_type, qty: `${toNumber(record.quantity_liters).toFixed(2)} L`,
        fat: record.fat_percentage == null ? '-' : `${toNumber(record.fat_percentage).toFixed(2)}%`, snf: record.snf == null ? '-' : toNumber(record.snf).toFixed(2),
        rate: formatCurrency(record.rate_per_liter), amount: formatCurrency(record.total_amount), notes: record.notes || '-'
      }))
    });
    finalizePdf(doc);
  } catch (error) {
    return sendError(res, error, 'Failed to export records PDF');
  }
};

const exportRecordsCsv = async (req, res) => {
  try {
    const customer = req.customer;
    const { records } = await getCustomerRecordDocumentData(customer, {
      start_date: req.query.start_date,
      end_date: req.query.end_date
    });

    const rows = [
      ['Date', 'Shift', 'Milk Type', 'Quantity (L)', 'Rate/L', 'Amount', 'Notes'].join(',')
    ];

    records.forEach((record) => {
      rows.push([
        formatDate(record.record_date),
        record.shift || '',
        record.milk_type || '',
        toNumber(record.quantity_liters).toFixed(2),
        toNumber(record.rate_per_liter).toFixed(2),
        toNumber(record.total_amount).toFixed(2),
        `"${String(record.notes || '').replace(/"/g, '""')}"`
      ].join(','));
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="delivery-statement.csv"');
    return res.send(rows.join('\n'));
  } catch (error) {
    return sendError(res, error, 'Failed to export records CSV');
  }
};

const getPayments = async (req, res) => {
  try {
    const customer = req.customer;
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Number.parseInt(req.query.limit || '10', 10));
    const offset = (page - 1) * limit;

    const whereClause = {
      milkman_id: customer.milkman_id,
      customer_id: customer.id
    };

    if (req.query.status) {
      whereClause.payment_status = req.query.status;
    }

    await syncPaymentLedger({ milkmanId: customer.milkman_id, customerId: customer.id });

    const [count, payments, fullData] = await Promise.all([
      Payment.count({ where: whereClause }),
      Payment.findAll({
        where: whereClause,
        order: [['payment_month', 'DESC'], ['payment_date', 'DESC'], ['created_at', 'DESC']],
        offset,
        limit
      }),
      getCustomerPaymentDocumentData(customer)
    ]);

    const filteredPayments = req.query.status
      ? fullData.payments.filter((payment) => payment.payment_status === req.query.status)
      : fullData.payments;
    const summary = getPaymentSummary(filteredPayments);

    const { getRuntimeSettings } = require('../services/adminSettingsService');
    const paymentSettings = getRuntimeSettings().payment;
    res.json({
      success: true,
      data: {
        payments,
        summary: {
          total_paid: Number(summary.total_paid.toFixed(2)),
          pending_balance: Number(summary.pending_balance.toFixed(2)),
          months_with_balance: summary.month_keys.size
        },
        payment_config: {
          upi_id: fullData.milkman?.upi_id || null,
          payee_name: fullData.milkman?.business_name || null,
          upi_enabled: Boolean(paymentSettings.upiEnabled && fullData.milkman?.upi_id),
          card_enabled: false,
          bank_enabled: paymentSettings.bankEnabled
        },
        pagination: buildPagination(count, page, limit)
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch payments');
  }
};

const getCashPaymentRequests = async (req, res) => {
  try {
    const requests = await getCustomerRequestList(req.customer);
    return res.json({
      success: true,
      data: { requests }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch payment requests');
  }
};

const submitOnlinePayment = async (req, res) => {
  try {
    const execution = await executeIdempotent({
      scope: `customer-payment:${req.customer.id}`,
      key: req.get('Idempotency-Key') || req.body.idempotency_key,
      payload: req.body || {},
      operation: async () => {
        const result = await createCustomerPaymentRequestResult(req.customer, req.body || {});
        return { status: 202, body: { success: true, message: 'Payment submitted for milkman verification. Your ledger will update only after approval.', data: result } };
      }
    });
    res.setHeader('Idempotency-Replayed', execution.replayed ? 'true' : 'false');
    return res.status(execution.status).json(execution.body);
  } catch (error) {
    return sendError(res, error, 'Failed to record payment');
  }
};

const submitCashPayment = async (req, res) => {
  try {
    const result = await createCustomerPaymentRequestResult(req.customer, { ...req.body, payment_source: 'cash' });
    return res.json({
      success: true,
      message: 'Cash payment request sent to your milkman for verification.',
      data: result
    });
  } catch (error) {
    return sendError(res, error, 'Failed to submit cash payment request');
  }
};

const exportPaymentInvoice = async (req, res) => {
  try {
    const customer = req.customer;
    const { payments, milkman, summary, customerProfile } = await getCustomerPaymentDocumentData(customer);

    const doc = createPdf();
    const milkmanProfile = { ...milkman?.get({ plain: true }), email: milkman?.User?.email };
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${buildPdfFileName(customer.full_name, 'Payment Invoice')}"`);
    doc.pipe(res);
    addDocumentHeader(doc, { title: 'Customer Payment Invoice', period: `Generated ${new Date().toLocaleString('en-IN')}`, milkman: milkmanProfile, customer: customerProfile });
    addSectionTitle(doc, 'Account Summary');
    addSummaryCards(doc, [
      { label: 'Total Due', value: formatCurrency(summary.total_due) }, { label: 'Total Paid', value: formatCurrency(summary.total_paid) },
      { label: 'Pending Balance', value: formatCurrency(summary.pending_balance) }, { label: 'Months Due', value: summary.month_keys.size }
    ]);
    addSectionTitle(doc, 'Complete Payment Details');
    addTable(doc, {
      columns: [
        { key: 'receipt', label: 'Receipt', width: 76 }, { key: 'month', label: 'Month', width: 58 }, { key: 'date', label: 'Paid On', width: 58 },
        { key: 'source', label: 'Source', width: 57 }, { key: 'reference', label: 'Reference', width: 76 }, { key: 'total', label: 'Total', width: 60, align: 'right' },
        { key: 'paid', label: 'Paid', width: 60, align: 'right' }, { key: 'status', label: 'Status', width: 66 }
      ],
      rows: payments.map((payment) => ({
        receipt: payment.receipt_number || '-', month: formatDate(payment.payment_month), date: formatDate(payment.payment_date || payment.created_at),
        source: payment.payment_source || payment.payment_method || '-', reference: payment.upi_reference_id || '-', total: formatCurrency(payment.total_amount),
        paid: formatCurrency(payment.paid_amount), status: payment.payment_status || 'pending'
      }))
    });
    addSectionTitle(doc, 'Notes');
    addDetailsGrid(doc, payments.filter((payment) => payment.notes).map((payment) => [payment.receipt_number || formatDate(payment.payment_month), payment.notes]));
    finalizePdf(doc);
  } catch (error) {
    return sendError(res, error, 'Failed to export payment invoice');
  }
};

const exportPaymentStatement = async (req, res) => {
  try {
    const customer = req.customer;
    const { payments } = await getCustomerPaymentDocumentData(customer);

    const rows = [
      ['Receipt Number', 'Payment Month', 'Payment Date', 'Source', 'UPI Reference', 'Total Amount', 'Paid Amount', 'Status', 'Notes'].join(',')
    ];

    payments.forEach((payment) => {
      rows.push([
        payment.receipt_number || '',
        formatDate(payment.payment_month),
        formatDate(payment.payment_date || payment.created_at),
        payment.payment_source || payment.payment_method || '',
        payment.upi_reference_id || '',
        toNumber(payment.total_amount).toFixed(2),
        toNumber(payment.paid_amount).toFixed(2),
        payment.payment_status || '',
        `"${String(payment.notes || '').replace(/"/g, '""')}"`
      ].join(','));
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="payment-statement.csv"');
    return res.send(rows.join('\n'));
  } catch (error) {
    return sendError(res, error, 'Failed to export payment statement');
  }
};

const getProducts = async (req, res) => {
  try {
    const products = await Product.findAll({
      where: {
        milkman_id: req.customer.milkman_id
      },
      order: [['created_at', 'DESC']]
    });

    return res.json({
      success: true,
      data: {
        products
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch products');
  }
};

const getOrders = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Number.parseInt(req.query.limit || '10', 10));
    const offset = (page - 1) * limit;
    const whereClause = { customer_id: req.customer.id };

    const [count, orders] = await Promise.all([
      ProductOrder.count({ where: whereClause }),
      ProductOrder.findAll({
        where: whereClause,
        include: [{ model: Product }],
        order: [['created_at', 'DESC']],
        offset,
        limit
      })
    ]);

    return res.json({
      success: true,
      data: {
        orders,
        pagination: buildPagination(count, page, limit)
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch orders');
  }
};

const createOrder = async (req, res) => {
  try {
    const { product_id, quantity, delivery_date, delivery_address } = req.body || {};
    if (!product_id || !quantity) {
      return res.status(400).json({ success: false, message: 'Product and quantity are required' });
    }

    const product = await Product.findOne({
      where: {
        id: product_id,
        milkman_id: req.customer.milkman_id
      }
    });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be greater than 0' });
    }

    const unitPrice = toNumber(product.price);
    const order = await ProductOrder.create({
      customer_id: req.customer.id,
      product_id,
      quantity: qty,
      unit_price: unitPrice,
      total_price: Number((unitPrice * qty).toFixed(2)),
      order_status: 'pending',
      delivery_date: delivery_date || null,
      delivery_address: delivery_address ? String(delivery_address).trim() : null,
      delivery_stage: null
    });

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: { order }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to create order');
  }
};

const cancelOrder = async (req, res) => {
  try {
    const order = await ProductOrder.findOne({
      where: {
        id: req.params.order_id,
        customer_id: req.customer.id
      }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    await order.update({ order_status: 'cancelled' });

    return res.json({
      success: true,
      message: 'Order cancelled successfully',
      data: { order }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to cancel order');
  }
};

const getDisputes = async (req, res) => {
  try {
    const disputes = await Dispute.findAll({
      where: {
        customer_id: req.customer.id,
        milkman_id: req.customer.milkman_id
      },
      order: [['created_at', 'DESC']]
    });

    return res.json({
      success: true,
      data: { disputes }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch disputes');
  }
};

const createDispute = async (req, res) => {
  try {
    const { dispute_type, dispute_description, related_record_id, amount_involved, title, description, category } = req.body || {};
    const resolvedDisputeType = String(dispute_type || title || category || '').trim();
    const resolvedDescription = String(dispute_description || description || '').trim();

    if (!resolvedDisputeType || !resolvedDescription) {
      return res.status(400).json({ success: false, message: 'Dispute type and description are required' });
    }

    const dispute = await Dispute.create({
      customer_id: req.customer.id,
      milkman_id: req.customer.milkman_id,
      dispute_type: resolvedDisputeType,
      description: resolvedDescription,
      milk_record_id: related_record_id ? Number.parseInt(related_record_id, 10) : null,
      amount_involved: amount_involved || null,
      status: 'open'
    });

    return res.status(201).json({
      success: true,
      message: 'Dispute created successfully',
      data: { dispute }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to create dispute');
  }
};

const postDisputeReply = async (req, res) => {
  try {
    const dispute = await Dispute.findOne({
      where: {
        id: req.params.dispute_id,
        customer_id: req.customer.id,
        milkman_id: req.customer.milkman_id
      }
    });

    if (!dispute) {
      return res.status(404).json({ success: false, message: 'Dispute not found' });
    }

    const reply = String(req.body?.reply || req.body?.message || '').trim();
    if (!reply) {
      return res.status(400).json({ success: false, message: 'Reply is required' });
    }

    const nextNotes = dispute.resolution_notes
      ? `${dispute.resolution_notes}\nCustomer: ${reply}`
      : `Customer: ${reply}`;

    await dispute.update({
      resolution_notes: nextNotes,
      status: dispute.status === 'resolved' ? 'resolved' : 'under_review'
    });

    return res.json({
      success: true,
      message: 'Reply posted successfully',
      data: { dispute }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to post dispute reply');
  }
};

const getProfile = async (req, res) => {
  try {
    const customer = await Customer.findByPk(req.customer.id, {
      include: [
        {
          model: User,
          attributes: ['id', 'email']
        },
        {
          model: Milkman,
          attributes: ['id', 'business_name', 'full_name', 'mobile_number', 'milkman_code'],
          include: [
            {
              model: User,
              attributes: ['id', 'email']
            }
          ]
        }
      ]
    });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    return res.json({
      success: true,
      data: {
        profile: {
          id: customer.id,
          full_name: customer.full_name,
          email: customer.User?.email || null,
          mobile_number: customer.mobile_number,
          address: customer.address,
          preferred_language: customer.preferred_language,
          created_at: customer.created_at,
          is_active: customer.is_active,
          milkman_id: customer.milkman_id,
          milkman: customer.Milkman
            ? {
                id: customer.Milkman.id,
                full_name: customer.Milkman.full_name,
                business_name: customer.Milkman.business_name,
                milkman_code: customer.Milkman.milkman_code,
                mobile_number: customer.Milkman.mobile_number,
                email: customer.Milkman.User?.email || null
              }
            : null,
          start_date: customer.start_date || null,
          business_name: customer.Milkman?.business_name || null
        }
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch profile');
  }
};

const updateProfile = async (req, res) => {
  try {
    const customer = await Customer.findByPk(req.customer.id, {
      include: [
        {
          model: User,
          attributes: ['id', 'email']
        }
      ]
    });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const updates = {};
    if (typeof req.body.mobile_number !== 'undefined') {
      updates.mobile_number = req.body.mobile_number;
    }
    if (typeof req.body.address !== 'undefined') {
      updates.address = req.body.address;
    }
    if (typeof req.body.preferred_language !== 'undefined') {
      if (!['en', 'hi', 'gu'].includes(req.body.preferred_language)) {
        return res.status(400).json({ success: false, message: 'Preferred language must be English, Hindi, or Gujarati' });
      }
      updates.preferred_language = req.body.preferred_language;
    }

    await customer.update(updates);

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile: {
          id: customer.id,
          full_name: customer.full_name,
          email: customer.User?.email || null,
          mobile_number: customer.mobile_number,
          address: customer.address,
          preferred_language: customer.preferred_language,
          created_at: customer.created_at,
          is_active: customer.is_active,
          milkman_id: customer.milkman_id
        }
      }
    });
  } catch (error) {
    return sendError(res, error, 'Failed to update profile');
  }
};

const getDeliveryAdjustments = async (req, res) => {
  try {
    const adjustments = await listCustomerAdjustments(req.customer.id);
    return res.json({ success: true, message: 'Delivery schedule retrieved.', data: { adjustments } });
  } catch (error) {
    return sendError(res, error, 'Failed to load delivery schedule');
  }
};

const createDeliveryAdjustment = async (req, res) => {
  try {
    const adjustment = await createCustomerAdjustment(req.customer, req.body || {});
    return res.status(201).json({ success: true, message: adjustment.adjustment_type === 'vacation' ? 'Vacation scheduled.' : 'Extra milk scheduled.', data: { adjustment } });
  } catch (error) {
    return sendError(res, error, 'Failed to schedule delivery change');
  }
};

const cancelDeliveryAdjustment = async (req, res) => {
  try {
    const adjustment = await cancelCustomerAdjustment(req.customer.id, Number(req.params.adjustment_id));
    return res.json({ success: true, message: 'Schedule entry cancelled.', data: { adjustment } });
  } catch (error) {
    return sendError(res, error, 'Failed to cancel schedule entry');
  }
};

module.exports = {
  getDashboardStats,
  getDeliveryRecords,
  exportRecordsPdf,
  exportRecordsCsv,
  getPayments,
  getCashPaymentRequests,
  submitOnlinePayment,
  submitCashPayment,
  exportPaymentInvoice,
  exportPaymentStatement,
  getProducts,
  getOrders,
  createOrder,
  cancelOrder,
  getDisputes,
  createDispute,
  postDisputeReply,
  getProfile,
  updateProfile,
  getDeliveryAdjustments,
  createDeliveryAdjustment,
  cancelDeliveryAdjustment
};










