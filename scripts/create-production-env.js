const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const templatePath = path.join(root, '.env.production.example');
const outputPath = path.join(root, '.env');

if (fs.existsSync(outputPath)) {
  throw new Error('Refusing to overwrite the existing root .env file');
}

const randomSecret = (bytes = 48) => crypto.randomBytes(bytes).toString('base64url');
const generated = {
  MYSQL_ROOT_PASSWORD: randomSecret(),
  MYSQL_PASSWORD: randomSecret(),
  JWT_SECRET: randomSecret(64),
  SETTINGS_ENCRYPTION_KEY: randomSecret(64)
};

let contents = fs.readFileSync(templatePath, 'utf8');
for (const [key, value] of Object.entries(generated)) {
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  if (!pattern.test(contents)) throw new Error(`Missing ${key} in production environment template`);
  contents = contents.replace(pattern, `${key}=${value}`);
}
contents = contents.replace(/^MIGRATION_DB_PASSWORD=.*$/m, `MIGRATION_DB_PASSWORD=${generated.MYSQL_ROOT_PASSWORD}`);

const descriptor = fs.openSync(outputPath, 'wx', 0o600);
try {
  fs.writeFileSync(descriptor, contents, { encoding: 'utf8' });
} finally {
  fs.closeSync(descriptor);
}
try {
  fs.chmodSync(outputPath, 0o600);
} catch (error) {
  if (process.platform !== 'win32') throw error;
}

console.log('Created root .env with independent random application secrets.');
console.log('Complete the domain, SMTP, WhatsApp, payment, and test-destination values before deployment.');
