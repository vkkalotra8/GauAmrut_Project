/**
 * Report Controller
 * Handles HTTP requests for report generation and export
 */

const reportService = require('../services/reportService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const PDFDocument = require('pdfkit');

const formatCurrency = (value) => {
  const amount = Number.parseFloat(value || 0);
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00';
};

const addPdfHeader = (doc, title, subtitle) => {
  doc.fontSize(18).text(title, { align: 'left' });
  doc.moveDown(0.2);
  if (subtitle) {
    doc.fontSize(10).fillColor('#555555').text(subtitle);
  }
  doc.fillColor('#000000');
  doc.moveDown(0.8);
};

const addLabelValue = (doc, label, value) => {
  doc.font('Helvetica-Bold').text(`${label}: `, { continued: true });
  doc.font('Helvetica').text(String(value ?? 'N/A'));
};

const renderMonthlySummaryPdf = (doc, reportData) => {
  addPdfHeader(
    doc,
    reportData?.header?.reportTitle || 'Monthly Summary Report',
    `Business: ${reportData?.header?.businessName || 'N/A'} | Generated: ${reportData?.header?.generatedDate || 'N/A'}`
  );

  addLabelValue(doc, 'Milkman Code', reportData?.milkman?.code || 'N/A');
  addLabelValue(doc, 'Total Quantity (L)', reportData?.milkStatistics?.totalQuantity || '0.00');
  addLabelValue(doc, 'Milk Amount', formatCurrency(reportData?.milkStatistics?.totalAmount));
  addLabelValue(doc, 'Total Records', reportData?.milkStatistics?.totalRecords || 0);
  doc.moveDown(0.6);

  doc.font('Helvetica-Bold').text('Payment Statistics');
  doc.font('Helvetica');
  addLabelValue(doc, 'Total Collected', formatCurrency(reportData?.paymentStatistics?.totalCollected));
  addLabelValue(doc, 'Paid Customers', reportData?.paymentStatistics?.paidCustomers || 0);
  addLabelValue(doc, 'Partial Customers', reportData?.paymentStatistics?.partialCustomers || 0);
  addLabelValue(doc, 'Pending Customers', reportData?.paymentStatistics?.pendingCustomers || 0);
  doc.moveDown(0.6);

  doc.font('Helvetica-Bold').text('Financial Summary');
  doc.font('Helvetica');
  addLabelValue(doc, 'Milk Due', formatCurrency(reportData?.financialSummary?.milkDue));
  addLabelValue(doc, 'Payment Collected', formatCurrency(reportData?.financialSummary?.paymentCollected));
  addLabelValue(doc, 'Collection %', `${reportData?.financialSummary?.percentageCollected || '0.00'}%`);
  addLabelValue(doc, 'Outstanding', formatCurrency(reportData?.financialSummary?.outstanding));
};

const renderCustomerMonthlyPdf = (doc, reportData) => {
  addPdfHeader(
    doc,
    reportData?.header?.reportTitle || 'Customer Monthly Report',
    `Business: ${reportData?.header?.businessName || 'N/A'} | Generated: ${reportData?.header?.generatedDate || 'N/A'}`
  );

  doc.font('Helvetica-Bold').text('Customer Details');
  doc.font('Helvetica');
  addLabelValue(doc, 'Name', reportData?.customer?.name || 'N/A');
  addLabelValue(doc, 'Phone', reportData?.customer?.phone || 'N/A');
  addLabelValue(doc, 'Address', reportData?.customer?.address || 'N/A');
  doc.moveDown(0.6);

  doc.font('Helvetica-Bold').text('Itemized Milk Records');
  doc.font('Helvetica').fontSize(9);
  doc.text('Date | Shift | Type | Quantity | Rate | Amount');
  doc.moveDown(0.2);
  const rows = reportData?.itemized?.records || [];
  rows.forEach((record) => {
    doc.text(
      `${record.date} | ${record.shift} | ${record.milkType} | ${record.quantity} | ${record.rate} | ${record.amount}`
    );
  });
  doc.moveDown(0.4);

  addLabelValue(doc, 'Total Quantity', reportData?.itemized?.summary?.totalQuantity || '0.00');
  addLabelValue(doc, 'Total Amount', formatCurrency(reportData?.itemized?.summary?.totalAmount));
  addLabelValue(doc, 'Total Paid', formatCurrency(reportData?.payment?.totalPaid));
  addLabelValue(doc, 'Amount Pending', formatCurrency(reportData?.payment?.amountPending));
  addLabelValue(doc, 'Payment Status', reportData?.payment?.paymentStatus || 'N/A');
};

const renderPaymentHistoryPdf = (doc, reportData) => {
  addPdfHeader(
    doc,
    reportData?.header?.reportTitle || 'Payment History Report',
    `Business: ${reportData?.header?.businessName || 'N/A'} | Generated: ${reportData?.header?.generatedDate || 'N/A'}`
  );

  doc.font('Helvetica-Bold').text('Customer Details');
  doc.font('Helvetica');
  addLabelValue(doc, 'Name', reportData?.customer?.name || 'N/A');
  addLabelValue(doc, 'Phone', reportData?.customer?.phone || 'N/A');
  addLabelValue(doc, 'Total Records', reportData?.totalRecords || 0);
  doc.moveDown(0.6);

  doc.font('Helvetica-Bold').text('Payment Entries');
  doc.font('Helvetica').fontSize(9);
  doc.text('Month/Year | Due | Paid | Status | Method | Recorded Date');
  doc.moveDown(0.2);
  const rows = reportData?.paymentHistory || [];
  rows.forEach((entry) => {
    doc.text(
      `${entry.month || '-'}-${entry.year || '-'} | ${entry.dueAmount} | ${entry.paidAmount} | ${entry.status} | ${entry.method} | ${entry.recordedDate}`
    );
  });
};

const renderProductSalesPdf = (doc, reportData) => {
  addPdfHeader(
    doc,
    reportData?.header?.reportTitle || 'Product Sales Report',
    `Business: ${reportData?.header?.businessName || 'N/A'} | Generated: ${reportData?.header?.generatedDate || 'N/A'}`
  );

  doc.font('Helvetica-Bold').text('Sales Data');
  doc.font('Helvetica').fontSize(9);
  doc.text('Type | Orders | Quantity | Revenue | Delivered | Pending | Cancelled');
  doc.moveDown(0.2);
  const rows = reportData?.salesData || [];
  rows.forEach((entry) => {
    doc.text(
      `${entry.type} | ${entry.totalOrders} | ${entry.totalQuantity} | ${entry.totalRevenue} | ${entry.delivered} | ${entry.pending} | ${entry.cancelled}`
    );
  });
  doc.moveDown(0.5);

  addLabelValue(doc, 'Total Orders', reportData?.summary?.totalOrders || 0);
  addLabelValue(doc, 'Total Revenue', formatCurrency(reportData?.summary?.totalRevenue));
  addLabelValue(doc, 'Average Order Value', formatCurrency(reportData?.summary?.averageOrderValue));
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

    const fileName = `report_${report_type}_${_month}_${_year}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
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

    doc.end();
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
