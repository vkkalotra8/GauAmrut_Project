/**
 * Report Controller
 * Handles HTTP requests for report generation and export
 */

const reportService = require('../services/reportService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const {
  addDetailsGrid, addDocumentHeader, addSectionTitle, addSummaryCards, addTable,
  buildPdfFileName, createPdf, finalizePdf
} = require('../utils/pdfDocument');

const formatCurrency = (value) => {
  const amount = Number.parseFloat(value || 0);
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00';
};

const renderMonthlySummaryPdf = (doc, reportData) => {
  addDocumentHeader(doc, { title: reportData.header?.reportTitle, period: `Generated ${reportData.header?.generatedDate}`, milkman: reportData.milkman });
  addSectionTitle(doc, 'Milk & Collection Summary');
  addSummaryCards(doc, [
    { label: 'Milk Quantity', value: `${reportData.milkStatistics?.totalQuantity || 0} L` },
    { label: 'Milk Due', value: `Rs ${formatCurrency(reportData.financialSummary?.milkDue)}` },
    { label: 'Collected', value: `Rs ${formatCurrency(reportData.paymentStatistics?.totalCollected)}` },
    { label: 'Outstanding', value: `Rs ${formatCurrency(reportData.financialSummary?.outstanding)}` }
  ]);
  addSectionTitle(doc, 'Operational Details');
  addDetailsGrid(doc, [
    ['Delivery Records', reportData.milkStatistics?.totalRecords], ['Active Customers', reportData.paymentStatistics?.totalCustomers],
    ['Paid Customers', reportData.paymentStatistics?.paidCustomers], ['Partially Paid', reportData.paymentStatistics?.partialCustomers],
    ['Pending Customers', reportData.paymentStatistics?.pendingCustomers], ['Collection Rate', `${reportData.financialSummary?.percentageCollected || 0}%`],
    ['Product Orders', reportData.productStatistics?.totalOrders], ['Product Revenue', `Rs ${formatCurrency(reportData.productStatistics?.totalRevenue)}`]
  ]);
};

const renderCustomerMonthlyPdf = (doc, reportData) => {
  addDocumentHeader(doc, { title: reportData.header?.reportTitle, period: `Generated ${reportData.header?.generatedDate} ${reportData.header?.generatedTime || ''}`, milkman: reportData.milkman, customer: reportData.customer });
  addSectionTitle(doc, 'Billing Summary');
  addSummaryCards(doc, [
    { label: 'Quantity', value: `${reportData.itemized?.summary?.totalQuantity || 0} L` },
    { label: 'Total Due', value: `Rs ${formatCurrency(reportData.payment?.totalDue)}` },
    { label: 'Paid', value: `Rs ${formatCurrency(reportData.payment?.totalPaid)}` },
    { label: 'Balance', value: `Rs ${formatCurrency(reportData.payment?.amountPending)}` }
  ]);
  addSectionTitle(doc, 'Delivery Details');
  addTable(doc, {
    columns: [
      { key: 'date', label: 'Date', width: 64 }, { key: 'shift', label: 'Shift', width: 48 }, { key: 'milkType', label: 'Milk', width: 54 },
      { key: 'quantityText', label: 'Qty (L)', width: 55, align: 'right' }, { key: 'fatText', label: 'FAT %', width: 48, align: 'right' },
      { key: 'snfText', label: 'SNF', width: 48, align: 'right' }, { key: 'rateText', label: 'Rate', width: 65, align: 'right' },
      { key: 'amountText', label: 'Amount', width: 79, align: 'right' }
    ],
    rows: (reportData.itemized?.records || []).map((row) => ({ ...row, quantityText: row.quantity, fatText: row.fatPercentage, snfText: row.snf, rateText: `Rs ${row.rate}`, amountText: `Rs ${row.amount}` }))
  });
  addSectionTitle(doc, 'Payment Details');
  addDetailsGrid(doc, [['Payment Status', reportData.payment?.paymentStatus], ['Payment Entries', reportData.payment?.paymentHistory?.length || 0]]);
  addTable(doc, {
    columns: [{ key: 'date', label: 'Date', width: 125 }, { key: 'amountText', label: 'Amount', width: 130, align: 'right' }, { key: 'method', label: 'Method', width: 128 }, { key: 'status', label: 'Status', width: 128 }],
    rows: (reportData.payment?.paymentHistory || []).map((row) => ({ ...row, amountText: `Rs ${row.amount}` })), emptyMessage: 'No payment entries for this period.'
  });
};

const renderPaymentHistoryPdf = (doc, reportData) => {
  addDocumentHeader(doc, { title: reportData.header?.reportTitle, period: `Generated ${reportData.header?.generatedDate}`, milkman: reportData.milkman, customer: reportData.customer });
  addSectionTitle(doc, 'Payment History');
  addTable(doc, {
    columns: [{ key: 'period', label: 'Month', width: 75 }, { key: 'due', label: 'Due', width: 88, align: 'right' }, { key: 'paid', label: 'Paid', width: 88, align: 'right' }, { key: 'status', label: 'Status', width: 80 }, { key: 'method', label: 'Method', width: 80 }, { key: 'recordedDate', label: 'Recorded', width: 100 }],
    rows: (reportData.paymentHistory || []).map((row) => ({ ...row, period: `${row.month || '-'}-${row.year || '-'}`, due: `Rs ${row.dueAmount}`, paid: `Rs ${row.paidAmount}` }))
  });
};

const renderProductSalesPdf = (doc, reportData) => {
  addDocumentHeader(doc, { title: reportData.header?.reportTitle, period: `Generated ${reportData.header?.generatedDate}`, milkman: reportData.milkman });
  addSectionTitle(doc, 'Sales Summary');
  addSummaryCards(doc, [
    { label: 'Orders', value: reportData.totalOrderCount || 0 }, { label: 'Revenue', value: `Rs ${formatCurrency(reportData.totalRevenue)}` },
    { label: 'Average Order', value: `Rs ${formatCurrency(reportData.averageOrderValue)}` }
  ]);
  addSectionTitle(doc, 'Product Details');
  addTable(doc, {
    columns: [{ key: 'type', label: 'Product', width: 102 }, { key: 'totalOrders', label: 'Orders', width: 60, align: 'right' }, { key: 'totalQuantity', label: 'Qty', width: 58, align: 'right' }, { key: 'revenue', label: 'Revenue', width: 85, align: 'right' }, { key: 'delivered', label: 'Delivered', width: 70, align: 'right' }, { key: 'pending', label: 'Pending', width: 66, align: 'right' }, { key: 'cancelled', label: 'Cancelled', width: 70, align: 'right' }],
    rows: (reportData.salesData || []).map((row) => ({ ...row, revenue: `Rs ${formatCurrency(row.totalRevenue)}` }))
  });
};

/**
 * GET /api/reports/milkmen/:milkman_id/summary
 * Generate monthly summary report for all customers
 */
exports.getMonthlySummaryReport = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { month, year } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate query parameters
    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    if (_month < 1 || _month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month. Please provide month between 1-12'
      });
    }

    const report = await reportService.generateMonthlySummaryReport(parseInt(milkman_id), _month, _year);

    return res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.REPORT_GENERATED,
      data: report
    });
  } catch (error) {
    console.error('Error in getMonthlySummaryReport:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/customers/:customer_id
 * Generate monthly report for a specific customer
 */
exports.getCustomerMonthlyReport = async (req, res) => {
  try {
    const { milkman_id, customer_id } = req.params;
    const { month, year } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate query parameters
    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    if (_month < 1 || _month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month. Please provide month between 1-12'
      });
    }

    const report = await reportService.generateMonthlyCustomerReport(
      parseInt(milkman_id),
      parseInt(customer_id),
      _month,
      _year
    );

    return res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.REPORT_GENERATED,
      data: report
    });
  } catch (error) {
    console.error('Error in getCustomerMonthlyReport:', error);

    if (error.message === 'CUSTOMER_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/all-customers
 * Generate reports for all active customers
 */
exports.getAllCustomerReports = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { month, year } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate query parameters
    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    if (_month < 1 || _month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month. Please provide month between 1-12'
      });
    }

    const reports = await reportService.generateMonthlyReportsAll(
      parseInt(milkman_id),
      _month,
      _year
    );

    return res.status(200).json({
      success: true,
      message: `${SUCCESS_MESSAGES.REPORTS_GENERATED} (${reports.length} customers)`,
      data: {
        totalCustomers: reports.length,
        reports: reports
      }
    });
  } catch (error) {
    console.error('Error in getAllCustomerReports:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/payment-history/:customer_id
 * Generate payment history report for a customer
 */
exports.getPaymentHistoryReport = async (req, res) => {
  try {
    const { milkman_id, customer_id } = req.params;
    const { limit = 12 } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    const report = await reportService.generatePaymentHistoryReport(
      parseInt(milkman_id),
      parseInt(customer_id),
      parseInt(limit)
    );

    return res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.REPORT_GENERATED,
      data: report
    });
  } catch (error) {
    console.error('Error in getPaymentHistoryReport:', error);

    if (error.message === 'CUSTOMER_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: ERROR_MESSAGES.CUSTOMER_NOT_FOUND
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/product-sales
 * Generate product sales analytics report
 */
exports.getProductSalesReport = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { month, year } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate query parameters
    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    if (_month < 1 || _month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month. Please provide month between 1-12'
      });
    }

    const report = await reportService.generateProductSalesReport(
      parseInt(milkman_id),
      _month,
      _year
    );

    return res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.REPORT_GENERATED,
      data: report
    });
  } catch (error) {
    console.error('Error in getProductSalesReport:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/available
 * Get list of available reports for a given month/year
 */
exports.getAvailableReports = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { month, year } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate query parameters
    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    if (_month < 1 || _month > 12) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month. Please provide month between 1-12'
      });
    }

    const reports = await reportService.getAvailableReports(
      parseInt(milkman_id),
      _month,
      _year
    );

    return res.status(200).json({
      success: true,
      message: SUCCESS_MESSAGES.AVAILABLE_REPORTS_FETCHED,
      data: reports
    });
  } catch (error) {
    console.error('Error in getAvailableReports:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/export-pdf
 * Export report as a downloadable PDF
 * Query params: report_type, month, year, customer_id (optional)
 */
exports.exportReportPDF = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { report_type, month, year, customer_id } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate parameters
    if (!report_type) {
      return res.status(400).json({
        success: false,
        message: 'report_type parameter is required'
      });
    }

    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    let reportData;

    switch (report_type) {
      case 'monthly_summary':
        reportData = await reportService.generateMonthlySummaryReport(parseInt(milkman_id), _month, _year);
        break;
      case 'customer_monthly':
        if (!customer_id) {
          return res.status(400).json({
            success: false,
            message: 'customer_id is required for customer_monthly report type'
          });
        }
        reportData = await reportService.generateMonthlyCustomerReport(
          parseInt(milkman_id),
          parseInt(customer_id),
          _month,
          _year
        );
        break;
      case 'payment_history':
        if (!customer_id) {
          return res.status(400).json({
            success: false,
            message: 'customer_id is required for payment_history report type'
          });
        }
        reportData = await reportService.generatePaymentHistoryReport(
          parseInt(milkman_id),
          parseInt(customer_id),
          12
        );
        break;
      case 'product_sales':
        reportData = await reportService.generateProductSalesReport(parseInt(milkman_id), _month, _year);
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid report_type. Supported types: monthly_summary, customer_monthly, payment_history, product_sales'
        });
    }

    const customerName = reportData?.customer?.name || 'All Customers';
    const fileName = buildPdfFileName(customerName, report_type);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = createPdf();
    doc.pipe(res);

    switch (report_type) {
      case 'monthly_summary':
        renderMonthlySummaryPdf(doc, reportData);
        break;
      case 'customer_monthly':
        renderCustomerMonthlyPdf(doc, reportData);
        break;
      case 'payment_history':
        renderPaymentHistoryPdf(doc, reportData);
        break;
      case 'product_sales':
        renderProductSalesPdf(doc, reportData);
        break;
      default:
        break;
    }

    finalizePdf(doc);
    return undefined;
  } catch (error) {
    console.error('Error in exportReportPDF:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};

/**
 * GET /api/reports/milkmen/:milkman_id/export-csv
 * Export report data as CSV
 * Query params: report_type, month, year, customer_id (optional)
 */
exports.exportReportCSV = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { report_type, month, year, customer_id } = req.query;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.UNAUTHORIZED
      });
    }

    // Validate parameters
    if (!report_type) {
      return res.status(400).json({
        success: false,
        message: 'report_type parameter is required'
      });
    }

    const currentDate = new Date();
    const _month = parseInt(month) || currentDate.getMonth() + 1;
    const _year = parseInt(year) || currentDate.getFullYear();

    let csvData = '';

    switch (report_type) {
      case 'customer_monthly':
        if (!customer_id) {
          return res.status(400).json({
            success: false,
            message: 'customer_id is required for this report type'
          });
        }
        const report = await reportService.generateMonthlyCustomerReport(
          parseInt(milkman_id),
          parseInt(customer_id),
          _month,
          _year
        );

        // Convert to CSV format
        csvData = 'Date,Shift,Milk Type,Quantity,Rate,Amount\n';
        report.itemized.records.forEach(record => {
          csvData += `${record.date},${record.shift},${record.milkType},${record.quantity},${record.rate},${record.amount}\n`;
        });
        csvData += `\nTotal Quantity,${report.itemized.summary.totalQuantity}\n`;
        csvData += `Total Amount,${report.itemized.summary.totalAmount}\n`;
        csvData += `Amount Paid,${report.payment.totalPaid}\n`;
        csvData += `Amount Pending,${report.payment.amountPending}\n`;
        break;

      case 'product_sales':
        const productReport = await reportService.generateProductSalesReport(parseInt(milkman_id), _month, _year);
        csvData = 'Product Type,Total Orders,Total Quantity,Total Revenue,Delivered,Pending,Cancelled\n';
        productReport.salesData.forEach(product => {
          csvData += `${product.type},${product.totalOrders},${product.totalQuantity},${product.totalRevenue},${product.delivered},${product.pending},${product.cancelled}\n`;
        });
        break;

      default:
        return res.status(400).json({
          success: false,
          message: 'CSV export supported for: customer_monthly, product_sales'
        });
    }

    // Set headers for CSV download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="report_${report_type}_${_month}_${_year}.csv"`);

    return res.status(200).send(csvData);
  } catch (error) {
    console.error('Error in exportReportCSV:', error);
    return res.status(500).json({
      success: false,
      message: error.message || ERROR_MESSAGES.INTERNAL_SERVER_ERROR
    });
  }
};
