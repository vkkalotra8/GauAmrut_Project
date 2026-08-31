require('dotenv').config();
const { QueryTypes } = require('sequelize');
const { sequelize, ensureSchemaCompatibility } = require('../src/config/database');

const MIGRATION_LOCK = 'gauamrut_schema_migrations';
const createAdminSettingsTable = async () => {
  await sequelize.getQueryInterface().createTable('admin_settings', {
    section: { type: require('sequelize').Sequelize.STRING(50), primaryKey: true },
    settings_data: { type: require('sequelize').Sequelize.JSON, allowNull: false },
    encrypted_data: { type: require('sequelize').Sequelize.TEXT('long'), allowNull: true },
    version: { type: require('sequelize').Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    created_at: { type: require('sequelize').Sequelize.DATE, allowNull: false, defaultValue: require('sequelize').Sequelize.literal('CURRENT_TIMESTAMP') },
    updated_at: { type: require('sequelize').Sequelize.DATE, allowNull: false, defaultValue: require('sequelize').Sequelize.literal('CURRENT_TIMESTAMP') }
  });
};

const migrations = [
  { id: '001_legacy_schema_compatibility', up: ensureSchemaCompatibility },
  { id: '002_admin_settings_database_storage', up: createAdminSettingsTable }
];

const ensureMigrationTable = () => sequelize.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id VARCHAR(150) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const runMigrations = async () => {
  await sequelize.authenticate();
  const lockRow = await sequelize.query('SELECT GET_LOCK(:lockName, 30) AS acquired', {
    replacements: { lockName: MIGRATION_LOCK },
    type: QueryTypes.SELECT,
    plain: true
  });
  if (Number(lockRow?.acquired) !== 1) throw new Error('Could not acquire the database migration lock');

  try {
    await ensureMigrationTable();
    const appliedRows = await sequelize.query('SELECT id FROM schema_migrations', { type: QueryTypes.SELECT });
    const applied = new Set(appliedRows.map((row) => row.id));

    for (const migration of migrations) {
      if (applied.has(migration.id)) {
        console.log(`Already applied: ${migration.id}`);
        continue;
      }
      console.log(`Applying migration: ${migration.id}`);
      await migration.up();
      await sequelize.query('INSERT INTO schema_migrations (id) VALUES (:id)', {
        replacements: { id: migration.id }
      });
      console.log(`Applied migration: ${migration.id}`);
    }
  } finally {
    await sequelize.query('SELECT RELEASE_LOCK(:lockName)', { replacements: { lockName: MIGRATION_LOCK } });
  }
};

if (require.main === module) {
  runMigrations()
    .catch((error) => {
      console.error(`Migration failed: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}

module.exports = { migrations, runMigrations };
