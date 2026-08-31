/**
 * Report Service
 * Handles generation of monthly reports, exports, and payment summaries
 */

const { MilkRecord, Payment, Customer, Milkman, Product, ProductOrder, User } = require('../models');
const { Op, fn, col, where } = require('sequelize');

const getMonthRange = (month, year) => {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  return { startDate, endDate };
};

const monthYearFilter = (field, month, year) => ([
  where(fn('MONTH', col(field)), month),
  where(fn('YEAR', col(field)), year)
]);

/**
 * Generate monthly report for a specific customer
 */
exports.generateMonthlyCustomerReport = async (milkmanId, customerId, month, year) => {
  const customer = await Customer.findOne({
    where: { id: customerId, milkman_id: milkmanId }
  });

  if (!customer) {
    throw new Error('CUSTOMER_NOT_FOUND');
  }

  const milkman = await Milkman.findByPk(milkmanId, { include: [{ model: User, attributes: ['email'] }] });
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const { startDate, endDate } = getMonthRange(month, year);

  const milkRecords = await MilkRecord.findAll({
    where: {
      customer_id: customerId,
      milkman_id: milkmanId,
      record_date: {
        [Op.between]: [startDate, endDate]
      }
    },
    order: [['record_date', 'ASC']]
  });

  let totalQuantity = 0;
  let totalAmount = 0;
  const itemizedRecords = milkRecords.map((record) => {
    const quantity = parseFloat(record.quantity_liters || 0);
    const amount = parseFloat(record.total_amount || 0);
    const rate = parseFloat(record.rate_per_liter || 0);

    totalQuantity += quantity;
    totalAmount += amount;

    return {
      date: new Date(record.record_date).toLocaleDateString('en-IN'),
      shift: record.shift,
      milkType: record.milk_type,
      fatPercentage: record.fat_percentage,
      snf: record.snf,
      quantity: quantity.toFixed(2),
      rate: rate.toFixed(2),
      amount: amount.toFixed(2)
    };
  });

  const payments = await Payment.findAll({
    where: {
      customer_id: customerId,
      milkman_id: milkmanId,
      [Op.and]: monthYearFilter('payment_month', month, year)
    },
    order: [['created_at', 'ASC']]
  });

  const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.paid_amount || 0), 0);
  const paymentStatus = totalPaid >= totalAmount ? 'PAID' : (totalPaid > 0 ? 'PARTIAL' : 'PENDING');
  const amountPending = Math.max(0, totalAmount - totalPaid);

  return {
    header: {
      businessName: milkman.business_name,
      reportTitle: `Monthly Report - ${new Date(year, month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`,
      generatedDate: new Date().toLocaleDateString('en-IN'),
      generatedTime: new Date().toLocaleTimeString('en-IN')
    },
    milkman: {
      id: milkman.id,
      business_name: milkman.business_name,
      full_name: milkman.full_name,
      mobile_number: milkman.mobile_number,
      milkman_code: milkman.milkman_code,
      upi_id: milkman.upi_id,
      email: milkman.User?.email
    },
    customer: {
      id: customer.id,
      name: customer.full_name,
      phone: customer.mobile_number,
      address: customer.address || 'N/A',
      joinDate: customer.start_date ? new Date(customer.start_date).toLocaleDateString('en-IN') : 'N/A',
      cow_rate: customer.cow_rate,
      buffalo_rate: customer.buffalo_rate,
      is_active: customer.is_active
    },
    itemized: {
      totalRecords: itemizedRecords.length,
      records: itemizedRecords,
      summary: {
        totalQuantity: totalQuantity.toFixed(2),
        totalAmount: totalAmount.toFixed(2)
      }
    },
    payment: {
      totalDue: totalAmount.toFixed(2),
      totalPaid: totalPaid.toFixed(2),
      amountPending: amountPending.toFixed(2),
      paymentStatus,
      paymentHistory: payments.map((p) => ({
        date: new Date(p.created_at).toLocaleDateString('en-IN'),
        amount: parseFloat(p.paid_amount || 0).toFixed(2),
        method: p.payment_method || 'cash',
        status: p.payment_status
      }))
    },
    metadata: {
      milkmanId,
      customerId,
      month,
      year,
      reportGeneratedAt: new Date().toISOString()
    }
  };
};

/**
 * Generate monthly reports for all active customers of a milkman
 */
exports.generateMonthlyReportsAll = async (milkmanId, month, year) => {
  const milkman = await Milkman.findByPk(milkmanId);
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const customers = await Customer.findAll({
    where: {
      milkman_id: milkmanId,
      is_active: true
    },
    attributes: ['id']
  });

  const reports = [];
  for (const customer of customers) {
    const report = await exports.generateMonthlyCustomerReport(milkmanId, customer.id, month, year);
    reports.push(report);
  }

  return reports;
};

/**
 * Generate summary report for all customers (high-level analytics)
 */
exports.generateMonthlySummaryReport = async (milkmanId, month, year) => {
  const milkman = await Milkman.findByPk(milkmanId, { include: [{ model: User, attributes: ['email'] }] });
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const { startDate, endDate } = getMonthRange(month, year);

  const milkStats = await MilkRecord.findOne({
    where: {
      milkman_id: milkmanId,
      record_date: {
        [Op.between]: [startDate, endDate]
      }
    },
    attributes: [
      [fn('SUM', col('quantity_liters')), 'totalQuantity'],
      [fn('SUM', col('total_amount')), 'totalAmount'],
      [fn('COUNT', col('id')), 'totalRecords']
    ],
    raw: true
  });

  const paymentStats = await Payment.findAll({
    where: {
      milkman_id: milkmanId,
      [Op.and]: monthYearFilter('payment_month', month, year)
    },
    attributes: [
      'payment_status',
      [fn('SUM', col('paid_amount')), 'totalPaid'],
      [fn('COUNT', col('id')), 'count']
    ],
    group: ['payment_status'],
    raw: true
  });

  let totalPaid = 0;
  let paidCount = 0;
  let partialCount = 0;
  let pendingCount = 0;

  paymentStats.forEach((stat) => {
    const paidValue = parseFloat(stat.totalPaid || 0);
    const statusCount = parseInt(stat.count || 0, 10);
    totalPaid += paidValue;
    if (stat.payment_status === 'paid') paidCount = statusCount;
    if (stat.payment_status === 'partial') partialCount = statusCount;
    if (stat.payment_status === 'pending') pendingCount = statusCount;
  });

  const customerCount = await Customer.count({
    where: { milkman_id: milkmanId, is_active: true }
  });

  const customerRows = await Customer.findAll({
    where: { milkman_id: milkmanId },
    attributes: ['id'],
    raw: true
  });
  const customerIds = customerRows.map((c) => c.id);

  let totalOrders = 0;
  let totalOrderRevenue = 0;
  if (customerIds.length > 0) {
    const productOrders = await ProductOrder.findOne({
      where: {
        customer_id: { [Op.in]: customerIds },
        created_at: {
          [Op.between]: [startDate, endDate]
        }
      },
      attributes: [
        [fn('COUNT', col('id')), 'totalOrders'],
        [fn('SUM', col('total_price')), 'totalRevenue']
      ],
      raw: true
    });
    totalOrders = parseInt(productOrders?.totalOrders || 0, 10);
    totalOrderRevenue = parseFloat(productOrders?.totalRevenue || 0);
  }

  const milkTotal = parseFloat(milkStats?.totalAmount || 0);

  return {
    header: {
      businessName: milkman.business_name,
      reportTitle: `Monthly Summary Report - ${new Date(year, month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`,
      generatedDate: new Date().toLocaleDateString('en-IN')
    },
    milkman: {
      id: milkmanId,
      business_name: milkman.business_name,
      full_name: milkman.full_name,
      mobile_number: milkman.mobile_number,
      milkman_code: milkman.milkman_code,
      upi_id: milkman.upi_id,
      email: milkman.User?.email
    },
    milkStatistics: {
      totalQuantity: parseFloat(milkStats?.totalQuantity || 0).toFixed(2),
      totalAmount: milkTotal.toFixed(2),
      totalRecords: parseInt(milkStats?.totalRecords || 0, 10)
    },
    paymentStatistics: {
      totalCollected: totalPaid.toFixed(2),
      paidCustomers: paidCount,
      partialCustomers: partialCount,
      pendingCustomers: pendingCount,
      totalCustomers: customerCount
    },
    productStatistics: {
      totalOrders,
      totalRevenue: totalOrderRevenue.toFixed(2)
    },
    financialSummary: {
      milkDue: milkTotal.toFixed(2),
      paymentCollected: totalPaid.toFixed(2),
      percentageCollected: milkTotal > 0 ? ((totalPaid / milkTotal) * 100).toFixed(2) : '0.00',
      outstanding: Math.max(0, milkTotal - totalPaid).toFixed(2)
    },
    metadata: {
      milkmanId,
      month,
      year,
      reportGeneratedAt: new Date().toISOString()
    }
  };
};

/**
 * Generate report for customer payment history
 */
exports.generatePaymentHistoryReport = async (milkmanId, customerId, limit = 12) => {
  const customer = await Customer.findOne({
    where: { id: customerId, milkman_id: milkmanId }
  });

  if (!customer) {
    throw new Error('CUSTOMER_NOT_FOUND');
  }

  const milkman = await Milkman.findByPk(milkmanId, { include: [{ model: User, attributes: ['email'] }] });
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const paymentHistory = await Payment.findAll({
    where: {
      customer_id: customerId,
      milkman_id: milkmanId
    },
    order: [['payment_month', 'DESC'], ['created_at', 'DESC']],
    limit
  });

  return {
    header: {
      businessName: milkman.business_name,
      reportTitle: 'Payment History Report',
      generatedDate: new Date().toLocaleDateString('en-IN')
    },
    milkman: {
      id: milkman.id,
      business_name: milkman.business_name,
      full_name: milkman.full_name,
      mobile_number: milkman.mobile_number,
      milkman_code: milkman.milkman_code,
      upi_id: milkman.upi_id,
      email: milkman.User?.email
    },
    customer: {
      id: customerId,
      name: customer.full_name,
      phone: customer.mobile_number,
      address: customer.address,
      joinDate: customer.start_date ? new Date(customer.start_date).toLocaleDateString('en-IN') : 'N/A',
      cow_rate: customer.cow_rate,
      buffalo_rate: customer.buffalo_rate,
      is_active: customer.is_active
    },
    paymentHistory: paymentHistory.map((payment) => {
      const paymentMonth = payment.payment_month ? new Date(payment.payment_month) : null;
      return {
        month: paymentMonth ? paymentMonth.getMonth() + 1 : null,
        year: paymentMonth ? paymentMonth.getFullYear() : null,
        dueAmount: parseFloat(payment.total_amount || 0).toFixed(2),
        paidAmount: parseFloat(payment.paid_amount || 0).toFixed(2),
        status: payment.payment_status,
        method: payment.payment_method || 'cash',
        recordedDate: new Date(payment.created_at).toLocaleDateString('en-IN')
      };
    }),
    totalRecords: paymentHistory.length
  };
};

/**
 * Generate analytics report for product sales
 */
exports.generateProductSalesReport = async (milkmanId, month, year) => {
  const milkman = await Milkman.findByPk(milkmanId, { include: [{ model: User, attributes: ['email'] }] });
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const { startDate, endDate } = getMonthRange(month, year);

  const orders = await ProductOrder.findAll({
    where: {
      created_at: {
        [Op.between]: [startDate, endDate]
      }
    },
    include: [
      {
        model: Customer,
        attributes: ['id', 'milkman_id'],
        where: { milkman_id: milkmanId },
        required: true
      },
      {
        model: Product,
        attributes: ['product_type', 'price', 'unit'],
        where: { milkman_id: milkmanId },
        required: true
      }
    ],
    attributes: ['id', 'order_status', 'quantity', 'total_price', 'created_at']
  });

  const productSales = {};
  orders.forEach((order) => {
    const productType = order.Product?.product_type || 'Unknown';
    if (!productSales[productType]) {
      productSales[productType] = {
        type: productType,
        totalOrders: 0,
        totalQuantity: 0,
        totalRevenue: 0,
        delivered: 0,
        pending: 0,
        cancelled: 0
      };
    }

    const quantity = parseInt(order.quantity || 0, 10);
    const totalPrice = parseFloat(order.total_price || 0);
    productSales[productType].totalOrders += 1;
    productSales[productType].totalQuantity += quantity;
    productSales[productType].totalRevenue += totalPrice;

    if (order.order_status === 'delivered') productSales[productType].delivered += 1;
    if (order.order_status === 'pending') productSales[productType].pending += 1;
    if (order.order_status === 'cancelled') productSales[productType].cancelled += 1;
  });

  const totalRevenue = orders.reduce((sum, o) => sum + parseFloat(o.total_price || 0), 0);

  return {
    header: {
      businessName: milkman.business_name,
      reportTitle: `Product Sales Report - ${new Date(year, month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`,
      generatedDate: new Date().toLocaleDateString('en-IN')
    },
    milkman: {
      id: milkman.id,
      business_name: milkman.business_name,
      full_name: milkman.full_name,
      mobile_number: milkman.mobile_number,
      milkman_code: milkman.milkman_code,
      upi_id: milkman.upi_id,
      email: milkman.User?.email
    },
    salesData: Object.values(productSales).map((item) => ({
      ...item,
      totalRevenue: parseFloat(item.totalRevenue.toFixed(2))
    })),
    totalOrderCount: orders.length,
    totalRevenue: totalRevenue.toFixed(2),
    averageOrderValue: orders.length > 0 ? (totalRevenue / orders.length).toFixed(2) : '0.00'
  };
};

/**
 * Generate detailed export data for PDF generation
 */
exports.formatReportForExport = (reportData) => ({
  ...reportData,
  exportFormat: 'pdf',
  pageSize: 'A4',
  orientation: 'portrait',
  formattedDate: new Date().toISOString()
});

/**
 * Get list of available reports for download/generation
 */
exports.getAvailableReports = async (milkmanId, month, year) => {
  const milkman = await Milkman.findByPk(milkmanId);
  if (!milkman) {
    throw new Error('MILKMAN_NOT_FOUND');
  }

  const { startDate, endDate } = getMonthRange(month, year);

  const hasRecords = await MilkRecord.count({
    where: {
      milkman_id: milkmanId,
      record_date: {
        [Op.between]: [startDate, endDate]
      }
    }
  });

  const hasPayments = await Payment.count({
    where: {
      milkman_id: milkmanId,
      [Op.and]: monthYearFilter('payment_month', month, year)
    }
  });

  const customerRows = await Customer.findAll({
    where: { milkman_id: milkmanId },
    attributes: ['id'],
    raw: true
  });
  const customerIds = customerRows.map((c) => c.id);

  let hasOrders = 0;
  if (customerIds.length > 0) {
    hasOrders = await ProductOrder.count({
      where: {
        customer_id: { [Op.in]: customerIds },
        created_at: {
          [Op.between]: [startDate, endDate]
        }
      }
    });
  }

  return {
    month,
    year,
    monthName: new Date(year, month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    available: [
      {
        name: 'monthly_summary',
        title: 'Monthly Summary Report',
        description: 'Aggregate summary of all customers, milk records, and payments',
        isAvailable: hasRecords > 0 || hasPayments > 0
      },
      {
        name: 'customer_reports',
        title: 'Individual Customer Reports',
        description: 'Detailed reports for each customer with itemized records',
        isAvailable: hasRecords > 0
      },
      {
        name: 'payment_history',
        title: 'Payment History Report',
        description: 'Payment tracking and collection analytics',
        isAvailable: hasPayments > 0
      },
      {
        name: 'product_sales',
        title: 'Product Sales Report',
        description: 'Sales analytics for all milk products',
        isAvailable: hasOrders > 0
      },
      {
        name: 'summary_and_billing',
        title: 'Summary & Billing Report',
        description: 'Combined summary with all customer bills',
        isAvailable: hasRecords > 0 || hasPayments > 0
      }
    ]
  };
};
