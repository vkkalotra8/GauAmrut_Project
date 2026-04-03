require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { testConnection, syncDatabase, ensureSchemaCompatibility, sequelize } = require('./config/database');
const { initSocket } = require('./realtime/socket');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Initialize Express App
const app = express();

const getAllowedOrigins = () => {
  const configuredOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([
    ...configuredOrigins,
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ]));
};

const allowedOrigins = getAllowedOrigins();

// ===========================
// MIDDLEWARE SETUP
// ===========================

// Security Middleware
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.port === '3000') {
        return callback(null, true);
      }
    } catch (_error) {
      // Ignore invalid origin and reject below.
    }

    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body Parser Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate Limiting Middleware
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.'
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.'
  }
});

// Rate limiting on all API routes can block normal multi-tab usage in development.
// Keep auth limiter active, but skip global limiter unless explicitly enabled.
if (process.env.ENABLE_GLOBAL_RATE_LIMIT === 'true') {
  app.use('/api', apiLimiter);
}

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

// Authentication Routes
app.use('/api/auth', authLimiter);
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

const startServer = async () => {
  try {
    // Test Database Connection
    await testConnection();

    // Ensure required schema updates exist for current code paths.
    await ensureSchemaCompatibility();

    // Sync Database Models (Only in development)
    if (process.env.NODE_ENV === 'development') {
      await syncDatabase();
    }

    // Start Server
    const PORT = process.env.PORT || 5000;
    const HOST = process.env.HOST || '0.0.0.0';
    const server = http.createServer(app);
    initSocket(server);

    server.listen(PORT, HOST, () => {
      console.log('GauAmrut API Server Started');
      console.log(`Port: ${PORT}`);
      console.log(`Host: ${HOST}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Database: ${process.env.DB_NAME || 'gauamrut'}`);
      console.log(`API Docs: http://localhost:${PORT}/api`);
      console.log(`Health Check: http://localhost:${PORT}/api/health`);
    });

    // Graceful Shutdown
    process.on('SIGINT', async () => {
      console.log('\n\n📴 Shutting down server...');
      server.close(async () => {
        await sequelize.close();
        console.log('✅ Server shut down gracefully');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();

module.exports = app;


