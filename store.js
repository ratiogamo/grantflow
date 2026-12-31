'use strict';

// Single-process JSON store. Every write is synchronous and atomic (temp file + rename).
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');

const dir = process.env.DATA_DIR || path.join(__dirname, 'data');
const files = path.join(dir, 'files');
const dbFile = path.join(dir, 'db.json');
fs.mkdirSync(files, { recursive: true, mode: 0o700 });

const empty = () => ({ settings: { business: '', contactName: '', email: '', phone: '', defaultFee: 0, apiKey: '', model: 'claude-sonnet-5-6' }, users: [], leads: [], clients: [], grants: [], files: [] });
// A corrupt database must stop the server, never be replaced with an empty one.
const db = fs.existsSync(dbFile) ? { ...empty(), ...JSON.parse(fs.readFileSync(dbFile, 'utf8')) } : empty();

function save() {
  const today = path.join(dir, `backup-${new Date().toISOString().slice(0, 10)}.json`);
  if (fs.existsSync(dbFile) && !fs.existsSync(today)) {
    fs.copyFileSync(dbFile, today);
    fs.readdirSync(dir).filter(f => f.startsWith('backup-')).sort().slice(0, -14).forEach(f => fs.unlinkSync(path.join(dir, f)));
  }
  fs.writeFileSync(`${dbFile}.tmp`, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(`${dbFile}.tmp`, dbFile);
}
const id = () => randomBytes(9).toString('base64url');

module.exports = { db, save, id, filePath: fileId => path.join(files, fileId) };
