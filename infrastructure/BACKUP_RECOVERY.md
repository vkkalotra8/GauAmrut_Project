# Backup and Recovery Runbook

GauAmrut creates a compressed MySQL backup each day at the time configured in Admin Settings. A production backup succeeds only after the archive is copied to the separately mounted off-site directory and its SHA-256 checksum and decompressed SQL size match the local copy.

## Storage setup

1. Provision storage outside the application VPS, such as an encrypted provider volume, NFS share, or object-storage mount.
2. Mount it on the host at the path in OFFSITE_BACKUP_HOST_DIR (the example uses /mnt/gauamrut-offsite).
3. Ensure the Docker daemon can write to that path.
4. Keep REQUIRE_OFFSITE_BACKUP=true in production.

Do not use another directory on the VPS root disk. That does not protect against server or disk loss.

## Daily check

In Admin Settings, confirm both Local verification: Passed and Off-site copy: Verified. Each .sql.gz archive has a neighboring .sql.gz.json manifest containing its checksum, compressed size, and decompressed SQL size. Local and off-site retention are applied independently.

## Restore drill

Copy one off-site archive to a machine with MySQL client tools and access to a non-production MySQL server, then run:

`ash
cd backend
npm run backup:restore-drill -- /path/to/gauamrut-TIMESTAMP.sql.gz
`

The command verifies the gzip archive, restores into a temporary database whose name ends in _restore_test, confirms tables exist, and removes that database afterward. Never point RESTORE_TEST_DB_NAME at a production database.

Run this drill after initial deployment, monthly, and after changes to MySQL or backup infrastructure. Record the date, archive name, table count, operator, and result outside the VPS.
