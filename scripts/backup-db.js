'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { root, database, runTool, checksum } = require('./mongo-tools');

async function backup() {
  const dir = path.resolve(process.argv[2] || process.env.BACKUP_DIR || path.join(root, 'backups'));
  const days = Number(process.env.RETENTION_DAYS || 7);
  if (!Number.isInteger(days) || days < 1) throw new Error('RETENTION_DAYS must be a positive integer.');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(dir, 'ecomut_mongo_backup_' + stamp + '_' + randomUUID() + '.gz');
  const temp = file + '.partial';
  const handle = fs.openSync(temp, 'wx', 0o600);
  try {
    try {
      runTool('mongodump', ['--archive', '--gzip'], ['ignore', handle, 'inherit']);
    } finally {
      fs.closeSync(handle);
    }
    const bytes = fs.statSync(temp).size;
    if (!bytes) throw new Error('mongodump produced an empty archive.');
    const meta = { database, bytes, sha256: await checksum(temp), createdAt: new Date().toISOString() };
    fs.writeFileSync(file + '.json', JSON.stringify(meta, null, 2), { flag: 'wx', mode: 0o600 });
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    fs.rmSync(file + '.json', { force: true });
    throw error;
  }
  console.log('Backup saved to ' + file);
  const cutoff = Date.now() - days * 86400000;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!item.isFile() || !/^ecomut_mongo_backup_[\w-]+\.gz$/.test(item.name)) continue;
    const old = path.join(dir, item.name);
    if (fs.statSync(old).mtimeMs >= cutoff) continue;
    fs.unlinkSync(old);
    fs.rmSync(old + '.json', { force: true });
  }
}

backup().catch(error => { console.error(error.message); process.exitCode = 1; });
