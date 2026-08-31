require('dotenv').config();
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { pipeline } = require('stream/promises');
const { inspectArchive } = require('../src/services/backupService');

const archivePath = path.resolve(process.argv[2] || '');
const databaseName = String(process.env.RESTORE_TEST_DB_NAME || 'gauamrut_restore_test').trim();

if (!/^[a-zA-Z0-9_]+_restore_test$/.test(databaseName)) {
  throw new Error('RESTORE_TEST_DB_NAME must end with _restore_test');
}
if (!archivePath || !fs.existsSync(archivePath)) {
  throw new Error('Pass an existing .sql.gz backup path as the first argument');
}

const mysqlArgs = [
  '--host', process.env.DB_HOST || 'localhost',
  '--port', String(process.env.DB_PORT || 3306),
  '--user', process.env.DB_USER || 'root',
  '--default-character-set=utf8mb4'
];
const mysqlEnv = { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' };

const runMysql = (args, capture = false) => new Promise((resolve, reject) => {
  const child = spawn(process.env.MYSQL_PATH || 'mysql', [...mysqlArgs, ...args], {
    env: mysqlEnv,
    windowsHide: true,
    stdio: ['ignore', capture ? 'pipe' : 'inherit', 'pipe']
  });
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', (chunk) => { stdout += chunk.toString(); });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  child.once('error', reject);
  child.once('close', (code) => code === 0
    ? resolve(stdout.trim())
    : reject(new Error(`mysql exited with code ${code}: ${stderr.trim()}`)));
});

const restoreArchive = async () => {
  const child = spawn(process.env.MYSQL_PATH || 'mysql', [...mysqlArgs, databaseName], {
    env: mysqlEnv,
    windowsHide: true,
    stdio: ['pipe', 'inherit', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  const exit = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => code === 0
      ? resolve()
      : reject(new Error(`Restore failed with code ${code}: ${stderr.trim()}`)));
  });
  await Promise.all([
    pipeline(fs.createReadStream(archivePath), zlib.createGunzip(), child.stdin),
    exit
  ]);
};

const main = async () => {
  const inspection = await inspectArchive(archivePath);
  await runMysql(['--execute', `DROP DATABASE IF EXISTS \`${databaseName}\`; CREATE DATABASE \`${databaseName}\`;`]);
  try {
    await restoreArchive();
    const tableCount = Number(await runMysql([
      '--batch', '--skip-column-names',
      '--execute', `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${databaseName}'`
    ], true));
    if (!Number.isInteger(tableCount) || tableCount < 1) throw new Error('Restored database contains no tables');
    console.log(`Restore drill passed: ${tableCount} tables, ${inspection.sql_bytes} SQL bytes verified.`);
  } finally {
    await runMysql(['--execute', `DROP DATABASE IF EXISTS \`${databaseName}\`;`]);
  }
};

main().catch((error) => {
  console.error(`Restore drill failed: ${error.message}`);
  process.exitCode = 1;
});
