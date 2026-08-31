const mysql = require('mysql2/promise');
require('dotenv').config();

async function updateMilkman() {
  const userId = Number.parseInt(process.env.TARGET_USER_ID, 10);
  const email = String(process.env.NEW_EMAIL || '').trim().toLowerCase();
  const businessName = String(process.env.NEW_BUSINESS_NAME || '').trim();
  if (!Number.isInteger(userId) || userId < 1 || !email || !businessName) {
    throw new Error('TARGET_USER_ID, NEW_EMAIL, and NEW_BUSINESS_NAME are required');
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'gauamrut'
  });

  try {
    await conn.execute('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
    await conn.execute('UPDATE milkmen SET business_name = ? WHERE user_id = ?', [businessName, userId]);

    const [users] = await conn.execute('SELECT id, email, role FROM users WHERE id = ?', [userId]);
    console.log('UPDATED USER:', users[0]);

    const [milkmen] = await conn.execute('SELECT id, full_name, mobile_number, business_name, milkman_code FROM milkmen WHERE user_id = ?', [userId]);
    console.log('UPDATED MILKMAN:', milkmen[0]);

    console.log('✅ Successfully updated milkman email and dairy name!');
  } finally {
    await conn.end();
  }
}

updateMilkman().catch(console.error);
