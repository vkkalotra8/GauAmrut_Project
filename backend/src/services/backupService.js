const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { createReadStream, createWriteStream } = require('fs');
const { Writable } = require('stream');
const { pipeline } = require('stream/promises');

const BACKUP_PREFIX = 'gauamrut-';
const BACKUP_SUFFIX = '.sql.gz';

const getBackupDirectory = () => path.resolve(
  process.env.BACKUP_DIR || path.join(process.cwd(), 'backups')
);

const getOffsiteBackupDirectory = () => {
  const configured = String(process.env.OFFSITE_BACKUP_DIR || '').trim();
  return configured ? path.resolve(configured) : null;
};

const isEnabled = (value) => ['1', 'true', 'yes'].includes(String(value || '').toLowerCase());

const timestampForFile = (date = new Date()) => date.toISOString().replace(/[:.]/g, '-');

const runDump = async (targetPath) => {
  const databaseName = process.env.DB_NAME || 'gauamrut';
  const command = process.env.MYSQLDUMP_PATH || 'mysqldump';
  const args = [
    '--host', process.env.DB_HOST || 'localhost',
    '--port', String(process.env.DB_PORT || 3306),
    '--user', process.env.DB_USER || 'root',
    '--single-transaction',
    '--quick',
    '--routines',
    '--triggers',
    '--events',
    '--set-gtid-purged=OFF',
    '--no-tablespaces',
    '--default-character-set=utf8mb4',
    databaseName
  ];

  const child = spawn(command, args, {
    env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr = (stderr + chunk.toString()).slice(-8000);
  });

  const exitPromise = new Promise((resolve, reject) => {
    child.once('error', (error) => {
      if (error.code === 'ENOENT') {
        reject(new Error('mysqldump is not installed or MYSQLDUMP_PATH is invalid.'));
        return;
      }
      reject(error);
    });
    child.once('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`mysqldump exited with code ${code}: ${stderr.trim() || 'unknown error'}`));
    });
  });

  await Promise.all([
    pipeline(child.stdout, zlib.createGzip({ level: 9 }), createWriteStream(targetPath, { flags: 'wx' })),
    exitPromise
  ]);

  return databaseName;
};

const inspectArchive = async (archivePath) => {
  const hash = crypto.createHash('sha256');
  let compressedBytes = 0;
  const hashStream = new Writable({
    write(chunk, _encoding, callback) {
      compressedBytes += chunk.length;
      hash.update(chunk);
      callback();
    }
  });
  await pipeline(createReadStream(archivePath), hashStream);

  let sqlBytes = 0;
  const sqlCounter = new Writable({
    write(chunk, _encoding, callback) {
      sqlBytes += chunk.length;
      callback();
    }
  });
  await pipeline(createReadStream(archivePath), zlib.createGunzip(), sqlCounter);
  if (sqlBytes === 0) throw new Error('Backup archive is empty after decompression.');

  return {
    checksum_sha256: hash.digest('hex'),
    compressed_bytes: compressedBytes,
    sql_bytes: sqlBytes,
    verified: true
  };
};

const removeExpiredBackups = async (directory, retentionDays, keepFile) => {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const entries = await fs.readdir(directory, { withFileTypes: true });
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.startsWith(BACKUP_PREFIX) || entry.name === keepFile) continue;
    if (!entry.name.endsWith(BACKUP_SUFFIX) && !entry.name.endsWith(`${BACKUP_SUFFIX}.json`)) continue;
    const fullPath = path.join(directory, entry.name);
    const stat = await fs.stat(fullPath);
    if (stat.mtimeMs < cutoff) {
      await fs.unlink(fullPath);
      removed += 1;
    }
  }
  return removed;
};

const writeManifestAtomically = async (manifestPath, manifest) => {
  const temporaryPath = manifestPath + '.part';
  await fs.writeFile(temporaryPath, JSON.stringify(manifest, null, 2), { encoding: 'utf8', flag: 'wx' });
  await fs.rename(temporaryPath, manifestPath);
};

const replicateBackupOffsite = async ({ sourcePath, manifest, retentionDays }) => {
  const directory = getOffsiteBackupDirectory();
  if (!directory) {
    if (isEnabled(process.env.REQUIRE_OFFSITE_BACKUP)) {
      throw new Error('OFFSITE_BACKUP_DIR is required when REQUIRE_OFFSITE_BACKUP is enabled.');
    }
    return { offsite_verified: false, offsite_file: '' };
  }
  if (directory === path.dirname(sourcePath)) {
    throw new Error('OFFSITE_BACKUP_DIR must be different from BACKUP_DIR.');
  }

  await fs.mkdir(directory, { recursive: true });
  const finalPath = path.join(directory, manifest.file_name);
  const temporaryPath = finalPath + '.part';
  const manifestPath = finalPath + '.json';
  try {
    await fs.copyFile(sourcePath, temporaryPath, fs.constants.COPYFILE_EXCL);
    const inspection = await inspectArchive(temporaryPath);
    if (inspection.checksum_sha256 !== manifest.checksum_sha256
      || inspection.compressed_bytes !== manifest.compressed_bytes
      || inspection.sql_bytes !== manifest.sql_bytes) {
      throw new Error('Off-site backup verification did not match the local archive.');
    }
    await fs.rename(temporaryPath, finalPath);
    const offsiteManifest = { ...manifest, offsite_verified: true };
    await writeManifestAtomically(manifestPath, offsiteManifest);
    const removed = await removeExpiredBackups(
      directory,
      Math.max(1, Number(retentionDays) || 30),
      manifest.file_name
    );
    return {
      offsite_verified: true,
      offsite_file: manifest.file_name,
      offsite_removed_files: removed
    };
  } catch (error) {
    await fs.unlink(temporaryPath).catch(() => undefined);
    await fs.unlink(finalPath).catch(() => undefined);
    await fs.unlink(manifestPath).catch(() => undefined);
    await fs.unlink(manifestPath + '.part').catch(() => undefined);
    throw error;
  }
};

const createDatabaseBackup = async ({ retentionDays = 30 } = {}) => {
  const directory = getBackupDirectory();
  await fs.mkdir(directory, { recursive: true });

  const createdAt = new Date();
  const fileName = `${BACKUP_PREFIX}${timestampForFile(createdAt)}${BACKUP_SUFFIX}`;
  const finalPath = path.join(directory, fileName);
  const temporaryPath = `${finalPath}.part`;
  const manifestPath = `${finalPath}.json`;

  try {
    const database = await runDump(temporaryPath);
    const inspection = await inspectArchive(temporaryPath);
    await fs.rename(temporaryPath, finalPath);

    const manifest = {
      version: 1,
      file_name: fileName,
      database,
      created_at: createdAt.toISOString(),
      ...inspection
    };
    await writeManifestAtomically(manifestPath, manifest);
    const offsite = await replicateBackupOffsite({
      sourcePath: finalPath,
      manifest,
      retentionDays
    });
    const removed_files = await removeExpiredBackups(directory, Math.max(1, Number(retentionDays) || 30), fileName);
    return { ...manifest, ...offsite, removed_files };
  } catch (error) {
    await fs.unlink(temporaryPath).catch(() => undefined);
    await fs.unlink(finalPath).catch(() => undefined);
    await fs.unlink(manifestPath).catch(() => undefined);
    throw error;
  }
};

module.exports = {
  createDatabaseBackup,
  inspectArchive,
  replicateBackupOffsite,
  getBackupDirectory,
  getOffsiteBackupDirectory
};
