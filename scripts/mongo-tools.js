'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
for (const file of ['backend/.env', '.env']) {
  const envFile = path.join(root, file);
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
}
const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecommerce';
const database = decodeURIComponent(uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)/i)?.[1] || '');
function checkDatabase(name) {
  if (!name || /[.*?$\\/\0]/.test(name)) throw new Error('Use a MongoDB URI with an explicit database name.');
}

function runTool(name, args, stdio) {
  checkDatabase(database);
  const tool = process.env.MONGO_TOOLS_BIN ? path.join(process.env.MONGO_TOOLS_BIN, name) : name;
  let command = tool;
  let prefix = [];
  if (spawnSync(tool, ['--version'], { stdio: 'ignore', windowsHide: true }).status !== 0) {
    const result = spawnSync('docker', ['ps', '--format', '{{.Names}}'], { encoding: 'utf8', windowsHide: true });
    const containers = (result.stdout || '').trim().split(/\s+/).filter(n => ['ecommerce-mongo', 'ecomut-prod-mongo'].includes(n));
    if (containers.length !== 1 || !/^mongodb:\/\/(localhost|127\.0\.0\.1|mongo)(:27017)?\//i.test(uri)) {
      throw new Error('Install MongoDB Database Tools or set MONGO_TOOLS_BIN to their bin directory.');
    }
    command = 'docker';
    prefix = ['exec', '-i', containers[0], name];
  }
  const result = spawnSync(command, [...prefix, '--uri=' + uri, ...args], { stdio, windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(name + ' failed. Check the tool output and database connection.');
}

async function checksum(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
module.exports = { root, database, checkDatabase, runTool, checksum };
