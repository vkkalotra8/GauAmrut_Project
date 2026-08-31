require('dotenv').config();
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../src/config/database');
const { migrations } = require('./migrate');

const requiredIndexes = [
  ['users', 'idx_users_email'],
  ['customers', 'idx_customers_milkman'],
  ['milk_records', 'idx_milkman_date'],
  ['milk_records', 'idx_milk_records_customer_month'],
  ['payments', 'idx_payments_month'],
  ['payment_requests', 'uq_payment_request_reference'],
  ['monthly_bills', 'uniq_monthly_bill_customer_month'],
  ['notifications', 'idx_recipient']
];

const quoteIdentifier = (value) => `\`${String(value).replace(/`/g, '``')}\``;

const verifyProductionDatabase = async () => {
  await sequelize.authenticate();
  const database = sequelize.getDatabaseName();
  const failures = [];

  const tables = await sequelize.query(
    `SELECT TABLE_NAME AS table_name, ENGINE AS engine
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = :database AND TABLE_TYPE = 'BASE TABLE'`,
    { replacements: { database }, type: QueryTypes.SELECT }
  );
  if (!tables.length) failures.push('Database contains no application tables');
  tables.filter((table) => table.engine !== 'InnoDB')
    .forEach((table) => failures.push(`${table.table_name} must use InnoDB, not ${table.engine}`));

  const appliedRows = await sequelize.query('SELECT id FROM schema_migrations', { type: QueryTypes.SELECT })
    .catch(() => []);
  const applied = new Set(appliedRows.map((row) => row.id));
  migrations.filter((migration) => !applied.has(migration.id))
    .forEach((migration) => failures.push(`Migration is not applied: ${migration.id}`));

  const indexes = await sequelize.query(
    `SELECT TABLE_NAME AS table_name, INDEX_NAME AS index_name
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = :database`,
    { replacements: { database }, type: QueryTypes.SELECT }
  );
  const indexSet = new Set(indexes.map((index) => `${index.table_name}:${index.index_name}`));
  requiredIndexes.filter(([table, index]) => !indexSet.has(`${table}:${index}`))
    .forEach(([table, index]) => failures.push(`Missing required index ${table}.${index}`));

  const foreignKeys = await sequelize.query(
    `SELECT TABLE_NAME AS child_table, COLUMN_NAME AS child_column,
            REFERENCED_TABLE_NAME AS parent_table, REFERENCED_COLUMN_NAME AS parent_column
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = :database AND REFERENCED_TABLE_NAME IS NOT NULL`,
    { replacements: { database }, type: QueryTypes.SELECT }
  );
  if (!foreignKeys.length) failures.push('No foreign-key constraints were found');

  for (const key of foreignKeys) {
    const sql = `SELECT COUNT(*) AS orphan_count
      FROM ${quoteIdentifier(key.child_table)} child
      LEFT JOIN ${quoteIdentifier(key.parent_table)} parent
        ON child.${quoteIdentifier(key.child_column)} = parent.${quoteIdentifier(key.parent_column)}
      WHERE child.${quoteIdentifier(key.child_column)} IS NOT NULL
        AND parent.${quoteIdentifier(key.parent_column)} IS NULL`;
    const row = await sequelize.query(sql, { type: QueryTypes.SELECT, plain: true });
    if (Number(row.orphan_count) > 0) {
      failures.push(`${key.child_table}.${key.child_column} has ${row.orphan_count} orphaned row(s)`);
    }
  }

  if (process.env.ALLOW_PRODUCTION_TEST_ACCOUNTS !== 'true') {
    const testAccounts = await sequelize.query(
      `SELECT COUNT(*) AS count FROM users
       WHERE email LIKE '%@example.com' OR email LIKE 'test%'`,
      { type: QueryTypes.SELECT, plain: true }
    );
    if (Number(testAccounts.count) > 0) failures.push(`Found ${testAccounts.count} probable test account(s)`);
  }

  if (failures.length) {
    throw new Error(`Production database verification failed:\n- ${failures.join('\n- ')}`);
  }
  console.log(`Production database verification passed: ${tables.length} tables, ${foreignKeys.length} foreign keys, ${requiredIndexes.length} critical indexes.`);
};

if (require.main === module) {
  verifyProductionDatabase()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}

module.exports = { verifyProductionDatabase, requiredIndexes, quoteIdentifier };
