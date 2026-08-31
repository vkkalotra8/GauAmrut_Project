require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');

const testDatabaseName = String(process.env.TEST_DB_NAME || 'gauamrut_test').trim();

const assertTestDatabaseName = (databaseName) => {
  if (!/^[a-zA-Z0-9_]+$/.test(databaseName) || !databaseName.endsWith('_test')) {
    throw new Error('Refusing to prepare database: TEST_DB_NAME must end with "_test"');
  }
};

const prepareTestDatabase = async () => {
  assertTestDatabaseName(testDatabaseName);
  const connectionOptions = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  };

  const adminConnection = await mysql.createConnection(connectionOptions);
  try {
    await adminConnection.query(`DROP DATABASE IF EXISTS \`${testDatabaseName}\``);
    await adminConnection.query(`CREATE DATABASE \`${testDatabaseName}\``);
  } finally {
    await adminConnection.end();
  }

  const schemaPath = path.join(__dirname, '../../database/schema.sql');
  const schema = (await fs.readFile(schemaPath, 'utf8'))
    .replace(/^CREATE DATABASE[^;]+;\s*/im, '')
    .replace(/^USE\s+[^;]+;\s*/im, '');
  const schemaConnection = await mysql.createConnection({
    ...connectionOptions,
    database: testDatabaseName
  });
  try {
    await schemaConnection.query(schema);
  } finally {
    await schemaConnection.end();
  }

  // Keep the isolated test schema on the same migration path as production.
  process.env.DB_NAME = testDatabaseName;
  const { sequelize } = require('../src/config/database');
  const { runMigrations } = require('./migrate');
  try {
    await runMigrations();
  } finally {
    await sequelize.close();
  }

  console.log(`Prepared isolated test database: ${testDatabaseName}`);
};

if (require.main === module) {
  prepareTestDatabase().catch((error) => {
    console.error(`Test database preparation failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { assertTestDatabaseName, prepareTestDatabase };
