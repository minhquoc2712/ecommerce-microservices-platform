'use strict';

const fs = require('node:fs');
const { database, checkDatabase, runTool, checksum } = require('./mongo-tools');

async function restore() {
  const file = process.argv[2];
  if (!file || !fs.statSync(file).isFile()) throw new Error('Provide a MongoDB gzip archive.');
  let source = process.env.BACKUP_SOURCE_DB || database;
  if (fs.existsSync(file + '.json')) {
    const meta = JSON.parse(fs.readFileSync(file + '.json', 'utf8'));
    if (fs.statSync(file).size !== meta.bytes || await checksum(file) !== meta.sha256) {
      throw new Error('Archive does not match its checksum manifest.');
    }
    source = meta.database;
  }
  checkDatabase(source);
  checkDatabase(database);
  const args = ['--archive', '--gzip', '--drop', '--stopOnError', '--nsInclude=' + source + '.*'];
  if (source !== database) args.push('--nsFrom=' + source + '.*', '--nsTo=' + database + '.*');
  const handle = fs.openSync(file, 'r');
  try {
    runTool('mongorestore', args, [handle, 'inherit', 'inherit']);
  } finally {
    fs.closeSync(handle);
  }
  console.log('Restored archive to database ' + database);
}

restore().catch(error => { console.error(error.message); process.exitCode = 1; });
