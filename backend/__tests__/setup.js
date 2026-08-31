require('dotenv').config();

/**
 * Jest Setup File
 * Runs before each test suite
 */

// Increase timeout for database operations
jest.setTimeout(30000);

// Mock environment variables if not set
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || '';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'gauamrut_test';

if (!process.env.DB_NAME.endsWith('_test')) {
  throw new Error('Backend tests require a DB_NAME ending with "_test"');
}

process.env.PORT = '0';
process.env.MONTHLY_BILLING_ENABLED = 'false';
process.env.REDIS_CACHE_ENABLED = 'false';

// Suppress console logs during tests (optional)
// global.console.log = jest.fn();
// global.console.error = jest.fn();
// global.console.warn = jest.fn();

console.log('Jest test environment initialized');
