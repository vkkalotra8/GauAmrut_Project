const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const {
  inspectArchive,
  replicateBackupOffsite
} = require('../src/services/backupService');

describe('off-site database backup replication', () => {
  let root;
  const originalOffsiteDirectory = process.env.OFFSITE_BACKUP_DIR;
  const originalRequired = process.env.REQUIRE_OFFSITE_BACKUP;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'gauamrut-backup-'));
    process.env.OFFSITE_BACKUP_DIR = path.join(root, 'offsite');
    process.env.REQUIRE_OFFSITE_BACKUP = 'true';
  });

  afterEach(async () => {
    if (originalOffsiteDirectory === undefined) delete process.env.OFFSITE_BACKUP_DIR;
    else process.env.OFFSITE_BACKUP_DIR = originalOffsiteDirectory;
    if (originalRequired === undefined) delete process.env.REQUIRE_OFFSITE_BACKUP;
    else process.env.REQUIRE_OFFSITE_BACKUP = originalRequired;
    await fs.rm(root, { recursive: true, force: true });
  });

  test('copies the archive atomically and verifies its checksum', async () => {
    const localDirectory = path.join(root, 'local');
    await fs.mkdir(localDirectory);
    const fileName = 'gauamrut-2026-08-30.sql.gz';
    const sourcePath = path.join(localDirectory, fileName);
    await fs.writeFile(sourcePath, zlib.gzipSync('CREATE TABLE backup_test (id INT);'));
    const inspection = await inspectArchive(sourcePath);
    const manifest = {
      version: 1,
      file_name: fileName,
      database: 'gauamrut',
      created_at: new Date().toISOString(),
      ...inspection
    };

    const result = await replicateBackupOffsite({ sourcePath, manifest, retentionDays: 30 });
    const copiedInspection = await inspectArchive(path.join(process.env.OFFSITE_BACKUP_DIR, fileName));
    const copiedManifest = JSON.parse(await fs.readFile(
      path.join(process.env.OFFSITE_BACKUP_DIR, fileName + '.json'),
      'utf8'
    ));

    expect(result.offsite_verified).toBe(true);
    expect(copiedInspection.checksum_sha256).toBe(inspection.checksum_sha256);
    expect(copiedManifest.offsite_verified).toBe(true);
    await expect(fs.access(path.join(process.env.OFFSITE_BACKUP_DIR, fileName + '.part'))).rejects.toThrow();
  });

  test('fails when production requires a destination but none is configured', async () => {
    delete process.env.OFFSITE_BACKUP_DIR;
    await expect(replicateBackupOffsite({
      sourcePath: path.join(root, 'unused.sql.gz'),
      manifest: { file_name: 'unused.sql.gz' },
      retentionDays: 30
    })).rejects.toThrow('OFFSITE_BACKUP_DIR is required');
  });
});
