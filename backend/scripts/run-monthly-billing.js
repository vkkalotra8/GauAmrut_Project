require('dotenv').config();
const { testConnection, sequelize } = require('../src/config/database');
const { generateMonthlyBills } = require('../src/services/monthlyBillingService');

const run = async () => {
  try {
    await testConnection();
    const result = await generateMonthlyBills(process.argv[2] || null);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
};

run();
