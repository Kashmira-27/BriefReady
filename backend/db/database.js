const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

const databaseDirectory = path.dirname(config.databasePath);
fs.mkdirSync(databaseDirectory, { recursive: true });

const database = new DatabaseSync(config.databasePath);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS analyses (
    id TEXT PRIMARY KEY,
    original_text TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);
`);

const insertAnalysis = database.prepare(
  'INSERT INTO analyses (id, original_text, result_json, created_at) VALUES (?, ?, ?, ?)'
);
const selectAnalyses = database.prepare(
  'SELECT id, original_text, result_json, created_at FROM analyses ORDER BY created_at DESC LIMIT ? OFFSET ?'
);
const selectAnalysis = database.prepare(
  'SELECT id, original_text, result_json, created_at FROM analyses WHERE id = ?'
);
const deleteAnalysis = database.prepare('DELETE FROM analyses WHERE id = ?');
const countAnalyses = database.prepare('SELECT COUNT(*) AS total FROM analyses');

function decodeRow(row) {
  if (!row) return null;
  return { id: row.id, originalText: row.original_text, createdAt: row.created_at, result: JSON.parse(row.result_json) };
}

function saveAnalysis(originalText, result) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  insertAnalysis.run(id, originalText, JSON.stringify(result), createdAt);
  return { id, createdAt };
}

function listAnalyses(limit = 20, offset = 0) {
  const rows = selectAnalyses.all(limit, offset);
  return { items: rows.map((row) => ({ id: row.id, originalText: row.original_text, createdAt: row.created_at })), total: countAnalyses.get().total };
}

function getAnalysis(id) { return decodeRow(selectAnalysis.get(id)); }
function removeAnalysis(id) { return deleteAnalysis.run(id).changes > 0; }

module.exports = { saveAnalysis, listAnalyses, getAnalysis, removeAnalysis };
