require('dotenv').config();
require('../src/models');

const { sequelize } = require('../src/config/database');

const runMigration = async () => {
  const alter = process.env.MIGRATE_ALTER === 'true';
  const force = process.env.MIGRATE_FORCE === 'true';
  const allowInProd = process.env.ALLOW_PROD_SCHEMA_SYNC === 'true';
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && !allowInProd) {
    console.error(
      'Refusing schema sync in production. Set ALLOW_PROD_SCHEMA_SYNC=true to continue explicitly.'
    );
    process.exit(1);
  }

  try {
    await sequelize.authenticate();
    await sequelize.sync({ alter, force });

    console.log('Database migration completed successfully.');
    console.log(
      `Mode: alter=${alter ? 'true' : 'false'}, force=${force ? 'true' : 'false'}`
    );

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error.message);
    await sequelize.close();
    process.exit(1);
  }
};

runMigration();

