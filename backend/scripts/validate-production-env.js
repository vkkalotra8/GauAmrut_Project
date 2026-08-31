const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { validateProductionEnvironment } = require('../src/config/environment');

process.env.NODE_ENV = 'production';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD;

const requiredText = [
  'APP_DOMAIN',
  'API_DOMAIN',
  'FRONTEND_URL',
  'CORS_ALLOWED_ORIGINS',
  'MYSQL_ROOT_PASSWORD',
  'MYSQL_PASSWORD',
  'OFFSITE_BACKUP_HOST_DIR',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_FROM'
];
const errors = [];
const placeholder = /example\.com|replace-with-|change[_-]to|your-domain/i;

for (const key of requiredText) {
  const value = String(process.env[key] || '').trim();
  if (!value) errors.push(`${key} is required`);
  else if (placeholder.test(value)) errors.push(`${key} still contains a placeholder`);
}

const appOrigin = `https://${process.env.APP_DOMAIN || ''}`;
if (process.env.FRONTEND_URL !== appOrigin) errors.push('FRONTEND_URL must exactly match APP_DOMAIN over HTTPS');
if (process.env.CORS_ALLOWED_ORIGINS !== appOrigin) errors.push('CORS_ALLOWED_ORIGINS must contain only the exact frontend HTTPS origin');
if (process.env.APP_DOMAIN === process.env.API_DOMAIN) errors.push('APP_DOMAIN and API_DOMAIN must be different hostnames');
if (String(process.env.REQUIRE_OFFSITE_BACKUP).toLowerCase() !== 'true') {
  errors.push('REQUIRE_OFFSITE_BACKUP must be true in production');
}

try {
  validateProductionEnvironment();
} catch (error) {
  errors.push(error.message);
}

if (errors.length) {
  console.error('Production environment validation failed:');
  errors.forEach((error) => console.error(`- ${error}`));
  process.exitCode = 1;
} else {
  console.log('Production environment validation passed. No secret values were displayed.');
}
