'use strict';

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');

function ensureInstalled(dir, label) {
  const manifest = require(path.join(dir, 'package.json'));
  const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
  if (dependencies.some(name => !fs.existsSync(path.join(dir, 'node_modules', name, 'package.json')))) {
    console.log(`[Setup] Installing ${label} dependencies...`);
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const res = spawnSync(npmCmd, ['install'], {
      cwd: dir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (res.status !== 0) {
      console.error(`[Setup] Failed to install ${label} dependencies.`);
      process.exit(res.status || 1);
    }
  }
}

ensureInstalled(backendDir, 'backend');
ensureInstalled(frontendDir, 'frontend');

const nodemonBin = path.join(backendDir, 'node_modules', 'nodemon', 'bin', 'nodemon.js');
const backendArgs = fs.existsSync(nodemonBin) ? [nodemonBin, 'index.js'] : ['index.js'];
const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js');

function spawnPrefixed(label, colorCode, cwd, args) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const prefix = `\x1b[${colorCode}m[${label}]\x1b[0m `;
  const pipeLines = (stream, out) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        out.write(`${prefix}${line}\n`);
      }
    });
    stream.on('end', () => {
      if (buffer) out.write(`${prefix}${buffer}\n`);
    });
  };

  pipeLines(child.stdout, process.stdout);
  pipeLines(child.stderr, process.stderr);
  return child;
}

console.log('Starting ecomut Backend (http://localhost:5000) & Frontend (http://localhost:5173)...');
console.log('Seller/Admin Portal: http://localhost:5173/#/admin (Press Ctrl+C to stop both)\n');

const backendProc = spawnPrefixed('backend', '36', backendDir, backendArgs);
const frontendProc = spawnPrefixed('frontend', '35', frontendDir, [viteBin]);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (process.platform === 'win32') {
    // Ctrl+C reaches the whole Windows console. Let its processes close first.
    setTimeout(() => {
      for (const child of [backendProc, frontendProc]) {
        if (child.pid && child.exitCode === null && child.signalCode === null) {
          spawnSync('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {
            stdio: 'ignore',
            windowsHide: true,
          });
        }
      }
      process.exit(code);
    }, 500);
  } else {
    backendProc.kill('SIGTERM');
    frontendProc.kill('SIGTERM');
    setTimeout(() => process.exit(code), 300).unref();
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

backendProc.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`[backend] exited with code ${code}`);
    shutdown(code);
  }
});

frontendProc.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`[frontend] exited with code ${code}`);
    shutdown(code);
  }
});
