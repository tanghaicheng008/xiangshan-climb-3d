/* 零依赖本机备份：把当前项目完整复制到 ../backups/时间戳目录 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const BACKUP_ROOT = path.resolve(ROOT, '..', 'backups');
const now = new Date();
const pad = n => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const DEST = path.join(BACKUP_ROOT, 'xiangshan-climb-3d-' + stamp);

function skip(name) {
  return name === '.git' || name === 'node_modules' || /^preview-.*\.png$/.test(name) || name === 'backups';
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

copyDir(ROOT, DEST);
console.log('BACKUP_OK', DEST);
