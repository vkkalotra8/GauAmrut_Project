const { Sequelize } = require('sequelize');
require('dotenv').config();

// Initialize Sequelize Connection
const sequelize = new Sequelize(
  process.env.DB_NAME || 'gauamrut',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '2681',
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
    process.exit(1);
  }
};

// Sync Database Models (Only in development)
const syncDatabase = async () => {
  try {
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      console.log('✅ Database models synchronized.');
    }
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
