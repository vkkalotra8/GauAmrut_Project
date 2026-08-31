require('dotenv').config();
const { validateProductionEnvironment } = require('./config/environment');
validateProductionEnvironment();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { testConnection, sequelize } = require('./config/database');
const { initSocket } = require('./realtime/socket');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { startMonthlyBillingJob } = require('./jobs/monthlyBillingJob');
const { startWhatsAppOutboxJob } = require('./jobs/whatsAppOutboxJob');
const { startDatabaseBackupJob } = require('./jobs/databaseBackupJob');
const { initializeCache, closeCache } = require('./services/cacheService');
const { initializeAdminSettings, getRuntimeSettings } = require('./services/adminSettingsService');
const { getAllowedOrigins, createOriginValidator } = require('./config/cors');

// Initialize Express App
const app = express();

if (process.env.TRUST_PROXY) {
  const numericTrustProxy = Number.parseInt(process.env.TRUST_PROXY, 10);
  app.set('trust proxy', Number.isNaN(numericTrustProxy) ? process.env.TRUST_PROXY : numericTrustProxy);
}

const allowedOrigins = getAllowedOrigins();
const validateOrigin = createOriginValidator(allowedOrigins);

// ===========================
// MIDDLEWARE SETUP
// ===========================

// Security Middleware
app.use(helmet());
app.use(cors({
  origin: validateOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body Parser Middleware
const requestBodyLimit = process.env.API_BODY_LIMIT || '1mb';
app.use(express.json({ limit: requestBodyLimit }));
app.use(express.urlencoded({ limit: requestBodyLimit, extended: true }));

// Rate Limiting Middleware
const parsePositiveInteger = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: parsePositiveInteger(process.env.API_RATE_LIMIT_MAX, 300),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.'
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: () => Number(getRuntimeSettings().security.maxLoginAttempts || 5),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.'
  }
});

const globalRateLimitEnabled = process.env.ENABLE_GLOBAL_RATE_LIMIT === 'true' ||
  (process.env.NODE_ENV === 'production' && process.env.ENABLE_GLOBAL_RATE_LIMIT !== 'false');

// ===========================
// IMPORT ROUTES
// ===========================
const authRoutes = require('./routes/authRoutes');
const milkmanRoutes = require('./routes/milkmanRoutes');
const customerRoutes = require('./routes/customerRoutes');
const milkRecordRoutes = require('./routes/milkRecordRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const productRoutes = require('./routes/productRoutes');
const reportRoutes = require('./routes/reportRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');

// ===========================
// API ROUTES
// ===========================

// Health Check Route
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'GauAmrut API Server is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0'
  });
});

if (globalRateLimitEnabled) {
  app.use('/api', apiLimiter);
}

// Authentication Routes
app.use('/api/auth/login', authLimiter);
app.use('/api/auth', authRoutes);

// Milkman Routes
app.use('/api/milkmen', milkmanRoutes);

// Customer Routes
app.use('/api/customers', customerRoutes);

// Milk Record Routes
app.use('/api/records', milkRecordRoutes);

// Payment Routes
app.use('/api/payments', paymentRoutes);

// Product Routes
app.use('/api/products', productRoutes);

// Report Routes
app.use('/api/reports', reportRoutes);

// Notification Routes
app.use('/api/notifications', notificationRoutes);

// Admin Routes
app.use('/api/admin', adminRoutes);

// API Documentation Route
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to GauAmrut API',
    version: '1.0.0',
    baseUrl: `http://localhost:${process.env.PORT || 5000}/api`,
    endpoints: {
      auth: {
        login: 'POST /api/auth/login',
        registerMilkman: 'POST /api/auth/register/milkman',
        registerCustomer: 'POST /api/auth/register/customer',
        logout: 'POST /api/auth/logout',
        verify: 'GET /api/auth/verify'
      },
      milkmen: {
        getProfile: 'GET /api/milkmen/:id',
        updateProfile: 'PUT /api/milkmen/:id',
        regenerateCode: 'POST /api/milkmen/:id/regenerate-code',
        getDashboard: 'GET /api/milkmen/:id/dashboard',
        getCustomers: 'GET /api/milkmen/:id/customers',
        addCustomer: 'POST /api/milkmen/:id/customers',
        updateCustomer: 'PUT /api/milkmen/:id/customers/:customer_id',
        deactivateCustomer: 'DELETE /api/milkmen/:id/customers/:customer_id',
        reactivateCustomer: 'PATCH /api/milkmen/:id/customers/:customer_id/reactivate',
        removeCustomerPermanently: 'DELETE /api/milkmen/:id/customers/:customer_id/permanent'
      },
      records: {
        addRecord: 'POST /api/records/milkmen/:milkman_id',
        getTodayRecords: 'GET /api/records/milkmen/:milkman_id/today',
        getByDate: 'GET /api/records/milkmen/:milkman_id/by-date',
        getCustomerRecords: 'GET /api/records/milkmen/:milkman_id/customers/:customer_id',
        getMonthlySummary: 'GET /api/records/milkmen/:milkman_id/customers/:customer_id/monthly',
        updateRecord: 'PUT /api/records/milkmen/:milkman_id/records/:record_id',
        deleteRecord: 'DELETE /api/records/milkmen/:milkman_id/records/:record_id'
      },
      payments: {
        getPayments: 'GET /api/payments/milkmen/:milkman_id',
        getCustomerPayments: 'GET /api/payments/milkmen/:milkman_id/customers/:customer_id',
        recordPayment: 'POST /api/payments/milkmen/:milkman_id',
        updatePayment: 'PUT /api/payments/milkmen/:milkman_id/:payment_id',
        deletePayment: 'DELETE /api/payments/milkmen/:milkman_id/:payment_id',
        getSummary: 'GET /api/payments/milkmen/:milkman_id/summary',
        getOutstanding: 'GET /api/payments/milkmen/:milkman_id/outstanding'
      },
      products: {
        getProducts: 'GET /api/products/milkmen/:milkman_id',
        getProduct: 'GET /api/products/milkmen/:milkman_id/:product_id',
        addProduct: 'POST /api/products/milkmen/:milkman_id',
        updateProduct: 'PUT /api/products/milkmen/:milkman_id/:product_id',
        deleteProduct: 'DELETE /api/products/milkmen/:milkman_id/:product_id',
        getOrders: 'GET /api/products/milkmen/:milkman_id/orders',
        getCustomerOrders: 'GET /api/products/milkmen/:milkman_id/customers/:customer_id/orders',
        createOrder: 'POST /api/products/milkmen/:milkman_id/customers/:customer_id/orders',
        updateOrder: 'PUT /api/products/milkmen/:milkman_id/orders/:order_id',
        getSalesSummary: 'GET /api/products/milkmen/:milkman_id/sales-summary'
      },
      reports: {
        getMonthlySummary: 'GET /api/reports/milkmen/:milkman_id/summary',
        getCustomerMonthly: 'GET /api/reports/milkmen/:milkman_id/customers/:customer_id',
        getAllCustomers: 'GET /api/reports/milkmen/:milkman_id/all-customers',
        getPaymentHistory: 'GET /api/reports/milkmen/:milkman_id/payment-history/:customer_id',
        getProductSales: 'GET /api/reports/milkmen/:milkman_id/product-sales',
        getAvailable: 'GET /api/reports/milkmen/:milkman_id/available',
        exportPDF: 'GET /api/reports/milkmen/:milkman_id/export-pdf',
        exportCSV: 'GET /api/reports/milkmen/:milkman_id/export-csv'
      },
      disputes: '/api/disputes/* (Coming)',
      notifications: '/api/notifications/* (Coming)',
      admin: {
        dashboard: 'GET /api/admin/dashboard',
        users: 'GET /api/admin/users',
        payments: 'GET /api/admin/payments',
        products: 'GET /api/admin/products',
        disputes: 'GET /api/admin/disputes',
        activityLogs: 'GET /api/admin/activity-logs',
        analytics: 'GET /api/admin/analytics'
      }
    }
  });
});

// ===========================
// ERROR HANDLING
// ===========================

// 404 Handler (Must be last)
app.use(notFoundHandler);

// Global Error Handler (Must be last)
app.use(errorHandler);

// ===========================
// DATABASE & SERVER INITIALIZATION
// ===========================

const startServer = async ({ port = process.env.PORT || 5000, registerSignalHandlers = true } = {}) => {
  try {
    // Test Database Connection
    await testConnection();

    await initializeAdminSettings();

    if (process.env.NODE_ENV !== 'test') {
      await startMonthlyBillingJob();
      startWhatsAppOutboxJob();
      startDatabaseBackupJob();
      await initializeCache();
    }

    // Start Server
    const PORT = Number(port);
    const HOST = process.env.HOST || '0.0.0.0';
    const server = http.createServer(app);
    initSocket(server);

    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(PORT, HOST, resolve);
    });
    const listeningPort = server.address().port;
    console.log('GauAmrut API Server Started');
    console.log(`Port: ${listeningPort}`);
    console.log(`Host: ${HOST}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Database: ${process.env.DB_NAME || 'gauamrut'}`);
    console.log(`API Docs: http://localhost:${listeningPort}/api`);
    console.log(`Health Check: http://localhost:${listeningPort}/api/health`);

    // Graceful Shutdown
    if (registerSignalHandlers) process.on('SIGINT', async () => {
      console.log('\n\n📴 Shutting down server...');
      server.close(async () => {
        await closeCache();
        await sequelize.close();
        console.log('✅ Server shut down gracefully');
        process.exit(0);
      });
    });

    return server;

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    if (require.main === module) process.exit(1);
    throw error;
  }
};

if (require.main === module) startServer();

module.exports = app;
module.exports.startServer = startServer;


