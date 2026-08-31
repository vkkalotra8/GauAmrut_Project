const { Sequelize } = require('sequelize');
require('dotenv').config();

// Initialize Sequelize Connection
// Determine DB password: use the env var when present (even if empty),
// otherwise pass `null` so no password is sent by default.
const dbPassword = (process.env.DB_PASSWORD !== undefined) ? process.env.DB_PASSWORD : null;

const sequelize = new Sequelize(
  process.env.DB_NAME || 'gauamrut',
  process.env.DB_USER || 'root',
  dbPassword,
  {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: {
      max: 10,
      min: 2,
      acquire: 30000,
      idle: 10000
    },
    define: {
      timestamps: true,
      underscored: true
    }
  }
);

// Test Database Connection
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
  } catch (error) {
    console.error('❌ Unable to connect to the database:', error);
    throw error;
  }
};

// Sync Database Models (Only in development)
const syncDatabase = async () => {
  try {
    const shouldSync = process.env.DB_SYNC_ON_START === 'true';
    if (!shouldSync) {
      console.log('ℹ️ Database sync on start is disabled (set DB_SYNC_ON_START=true to enable).');
      return;
    }

    const useAlter = process.env.DB_SYNC_ALTER === 'true';
    const useForce = process.env.DB_SYNC_FORCE === 'true';

    if (useAlter && useForce) {
      throw new Error('DB_SYNC_ALTER and DB_SYNC_FORCE cannot both be true');
    }

    await sequelize.sync({ alter: useAlter, force: useForce });
    console.log('✅ Database models synchronized.');
  } catch (error) {
    console.error('❌ Error synchronizing database:', error);
  }
};

// Ensure backward-compatible schema updates needed by current app features.
const ensureSchemaCompatibility = async () => {
  try {
    const queryInterface = sequelize.getQueryInterface();
    const table = await queryInterface.describeTable('product_orders');

    if (!table.delivery_address) {
      await queryInterface.addColumn('product_orders', 'delivery_address', {
        type: Sequelize.STRING(500),
        allowNull: true
      });
      console.log('✅ Added missing column product_orders.delivery_address');
    }

    if (!table.delivery_stage) {
      await queryInterface.addColumn('product_orders', 'delivery_stage', {
        type: Sequelize.STRING(50),
        allowNull: true
      });
      console.log('✅ Added missing column product_orders.delivery_stage');
    }

    const customerTable = await queryInterface.describeTable('customers');
    const deliveryDefaults = [
      'default_morning_cow_qty',
      'default_morning_buffalo_qty',
      'default_evening_cow_qty',
      'default_evening_buffalo_qty'
    ];

    for (const column of deliveryDefaults) {
      if (!customerTable[column]) {
        await queryInterface.addColumn('customers', column, {
          type: Sequelize.DECIMAL(5, 2),
          allowNull: false,
          defaultValue: 0
        });
        console.log(`Added missing column customers.${column}`);
      }
    }

    for (const column of ['morning_route_order', 'evening_route_order']) {
      if (!customerTable[column]) {
        await queryInterface.addColumn('customers', column, {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 2147483647
        });
        console.log(`Added missing column customers.${column}`);
      }
    }

    if (!customerTable.preferred_language) {
      await queryInterface.addColumn('customers', 'preferred_language', {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'en'
      });
      console.log('Added missing column customers.preferred_language');
    }

    const milkRecordTable = await queryInterface.describeTable('milk_records');
    if (!milkRecordTable.fat_percentage) {
      await queryInterface.addColumn('milk_records', 'fat_percentage', {
        type: Sequelize.DECIMAL(4, 2),
        allowNull: true
      });
      console.log('Added missing column milk_records.fat_percentage');
    }
    if (!milkRecordTable.snf) {
      await queryInterface.addColumn('milk_records', 'snf', {
        type: Sequelize.DECIMAL(4, 2),
        allowNull: true
      });
      console.log('Added missing column milk_records.snf');
    }
    if (!milkRecordTable.deleted_at) {
      await queryInterface.addColumn('milk_records', 'deleted_at', { type: Sequelize.DATE, allowNull: true });
      await queryInterface.addIndex('milk_records', ['deleted_at'], { name: 'idx_milk_records_deleted_at' });
      console.log('Added soft-delete support to milk_records');
    }

    const disputeTable = await queryInterface.describeTable('disputes');
    if (!disputeTable.priority) {
      await queryInterface.addColumn('disputes', 'priority', {
        type: Sequelize.ENUM('low', 'normal', 'high', 'urgent'),
        allowNull: false,
        defaultValue: 'normal'
      });
    }
    if (!disputeTable.assigned_admin_id) {
      await queryInterface.addColumn('disputes', 'assigned_admin_id', { type: Sequelize.INTEGER, allowNull: true });
      await queryInterface.addIndex('disputes', ['assigned_admin_id'], { name: 'idx_disputes_assigned_admin' });
    }
    if (!disputeTable.escalated) {
      await queryInterface.addColumn('disputes', 'escalated', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    }
    if (!disputeTable.resolved_at) {
      await queryInterface.addColumn('disputes', 'resolved_at', { type: Sequelize.DATE, allowNull: true });
    }

    const paymentTable = await queryInterface.describeTable('payments');
    if (!paymentTable.payment_source) {
      await queryInterface.addColumn('payments', 'payment_source', {
        type: Sequelize.ENUM('cash', 'upi_qr', 'razorpay', 'bank_transfer'),
        allowNull: true
      });
      console.log('Added missing column payments.payment_source');
    }
    if (!paymentTable.upi_reference_id) {
      await queryInterface.addColumn('payments', 'upi_reference_id', { type: Sequelize.STRING(100), allowNull: true });
      console.log('Added missing column payments.upi_reference_id');
    }
    if (!paymentTable.receipt_number) {
      await queryInterface.addColumn('payments', 'receipt_number', { type: Sequelize.STRING(50), allowNull: true });
      await sequelize.query(`
        UPDATE payments
        SET payment_source = CASE WHEN payment_method = 'cash' THEN 'cash' ELSE 'bank_transfer' END,
            receipt_number = CONCAT(
              'GA-',
              DATE_FORMAT(COALESCE(payment_date, created_at), '%Y%m%d'),
              '-',
              LPAD(id, 8, '0')
            )
        WHERE paid_amount > 0 AND receipt_number IS NULL
      `);
      await queryInterface.addIndex('payments', ['receipt_number'], { unique: true, name: 'uniq_payments_receipt_number' });
      console.log('Added missing column payments.receipt_number');
    }
    if (!paymentTable.deleted_at) {
      await queryInterface.addColumn('payments', 'deleted_at', { type: Sequelize.DATE, allowNull: true });
      await queryInterface.addIndex('payments', ['deleted_at'], { name: 'idx_payments_deleted_at' });
      console.log('Added soft-delete support to payments');
    }

    const userTable = await queryInterface.describeTable('users');
    if (!userTable.admin_role) {
      await queryInterface.addColumn('users', 'admin_role', {
        type: Sequelize.ENUM('super_admin', 'operations', 'finance', 'support'),
        allowNull: true
      });
      await sequelize.query("UPDATE users SET admin_role = 'super_admin' WHERE role = 'admin' AND admin_role IS NULL");
      console.log('Added administrator access roles to users');
    }
    for (const column of ['email_verified', 'mobile_verified']) {
      if (!userTable[column]) {
        await queryInterface.addColumn('users', column, {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false
        });
      }
    }

    const milkmanTable = await queryInterface.describeTable('milkmen');
    if (!milkmanTable.upi_id) {
      await queryInterface.addColumn('milkmen', 'upi_id', { type: Sequelize.STRING(100), allowNull: true });
    }

    const tables = await queryInterface.showAllTables();
    if (!tables.map(String).some((name) => name.toLowerCase() === 'payment_requests')) {
      await queryInterface.createTable('payment_requests', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        legacy_source_id: { type: Sequelize.INTEGER, allowNull: true, unique: true },
        customer_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' }, onDelete: 'RESTRICT' },
        milkman_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' }, onDelete: 'RESTRICT' },
        amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        payment_source: { type: Sequelize.ENUM('cash', 'upi_qr', 'razorpay', 'bank_transfer'), allowNull: false },
        reference_id: { type: Sequelize.STRING(100), allowNull: true },
        status: { type: Sequelize.ENUM('pending', 'processing', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
        risk_level: { type: Sequelize.ENUM('normal', 'review', 'high'), allowNull: false, defaultValue: 'normal' },
        risk_reasons: { type: Sequelize.JSON, allowNull: false },
        customer_note: { type: Sequelize.STRING(500), allowNull: true },
        reviewer_note: { type: Sequelize.STRING(500), allowNull: true },
        reviewed_by: { type: Sequelize.INTEGER, allowNull: true },
        reviewed_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('payment_requests', ['payment_source', 'reference_id'], { unique: true, name: 'uniq_payment_request_reference' });
      await queryInterface.addIndex('payment_requests', ['milkman_id', 'status', 'created_at'], { name: 'idx_payment_request_review_queue' });
      await queryInterface.addIndex('payment_requests', ['customer_id', 'created_at'], { name: 'idx_payment_request_customer' });
      console.log('Added payment verification request ledger');
    }
    if (!tables.map(String).some((name) => name.toLowerCase() === 'registration_otps')) {
      await queryInterface.createTable('registration_otps', {
        id: { type: Sequelize.STRING(36), primaryKey: true },
        email: { type: Sequelize.STRING(150), allowNull: false },
        mobile_number: { type: Sequelize.STRING(20), allowNull: false },
        email_otp_hash: { type: Sequelize.STRING(64), allowNull: false },
        whatsapp_otp_hash: { type: Sequelize.STRING(64), allowNull: true },
        whatsapp_required: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        attempts: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        consumed_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
    }
    if (!tables.map(String).some((name) => name.toLowerCase() === 'delivery_adjustments')) {
      await queryInterface.createTable('delivery_adjustments', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        customer_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' }, onDelete: 'CASCADE' },
        milkman_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' }, onDelete: 'CASCADE' },
        adjustment_type: { type: Sequelize.ENUM('vacation', 'extra'), allowNull: false },
        start_date: { type: Sequelize.DATEONLY, allowNull: false },
        end_date: { type: Sequelize.DATEONLY, allowNull: false },
        shift: { type: Sequelize.ENUM('all', 'morning', 'evening'), allowNull: false, defaultValue: 'all' },
        cow_quantity: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        buffalo_quantity: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        note: { type: Sequelize.STRING(255), allowNull: true },
        status: { type: Sequelize.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
    }
    if (!tables.map(String).some((name) => name.toLowerCase() === 'monthly_bills')) {
      await queryInterface.createTable('monthly_bills', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        milkman_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'milkmen', key: 'id' }, onDelete: 'CASCADE' },
        customer_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'customers', key: 'id' }, onDelete: 'CASCADE' },
        billing_month: { type: Sequelize.DATEONLY, allowNull: false },
        opening_balance: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        milk_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        paid_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        closing_balance: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        generated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('monthly_bills', ['customer_id', 'billing_month'], { unique: true, name: 'uniq_monthly_bill_customer_month' });
      await queryInterface.addIndex('monthly_bills', ['milkman_id', 'billing_month'], { name: 'idx_monthly_bill_milkman_month' });
    }
    if (!tables.map(String).some((name) => name.toLowerCase() === 'idempotency_keys')) {
      await queryInterface.createTable('idempotency_keys', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        owner_scope: { type: Sequelize.STRING(100), allowNull: false },
        idempotency_key: { type: Sequelize.STRING(100), allowNull: false },
        request_hash: { type: Sequelize.STRING(64), allowNull: false },
        status: { type: Sequelize.ENUM('processing', 'completed', 'failed'), allowNull: false, defaultValue: 'processing' },
        response_status: { type: Sequelize.INTEGER, allowNull: true },
        response_body: { type: Sequelize.JSON, allowNull: true },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('idempotency_keys', ['owner_scope', 'idempotency_key'], { unique: true, name: 'uniq_idempotency_scope_key' });
      await queryInterface.addIndex('idempotency_keys', ['expires_at'], { name: 'idx_idempotency_expiry' });
    }
    if (!tables.map(String).some((name) => name.toLowerCase() === 'whatsapp_outbox')) {
      await queryInterface.createTable('whatsapp_outbox', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        event_key: { type: Sequelize.STRING(150), allowNull: false, unique: true },
        mobile_number: { type: Sequelize.STRING(20), allowNull: false },
        template_name: { type: Sequelize.STRING(100), allowNull: false },
        parameters: { type: Sequelize.JSON, allowNull: false },
        status: { type: Sequelize.ENUM('pending', 'sending', 'sent', 'failed'), allowNull: false, defaultValue: 'pending' },
        attempts: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        next_attempt_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        sent_at: { type: Sequelize.DATE, allowNull: true },
        last_error: { type: Sequelize.STRING(500), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('whatsapp_outbox', ['status', 'next_attempt_at'], { name: 'idx_whatsapp_outbox_pending' });
    }
  } catch (error) {
    console.error('❌ Schema compatibility check failed:', error.message);
    throw error;
  }
};

module.exports = {
  sequelize,
  testConnection,
  syncDatabase,
  ensureSchemaCompatibility
};
