import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as sqliteVec from 'sqlite-vec';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function memoryFilePath(dir, id) {
  const name = UUID.test(id) ? id.toLowerCase() : createHash('sha256').update(String(id)).digest('hex');
  return path.join(dir, `memory_${name}.sqlite`);
}

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS memory_meta (
  schema_version INTEGER NOT NULL,
  embedding_model TEXT NOT NULL,
  embedding_dimensions INTEGER NOT NULL,
  embedding_encoding TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  title TEXT,
  content TEXT NOT NULL,
  source_json TEXT,
  tags_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  content_hash TEXT NOT NULL UNIQUE,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS memory_chunks (
  id INTEGER PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding BLOB,
  embedding_model TEXT,
  embedding_dimensions INTEGER,
  index_status TEXT NOT NULL CHECK (index_status IN ('pending', 'indexed', 'failed')),
  index_error TEXT,
  UNIQUE (memory_id, chunk_index)
);
CREATE INDEX IF NOT EXISTS idx_chunks_status ON memory_chunks(index_status, embedding_model);
CREATE INDEX IF NOT EXISTS idx_memories_updated ON memories(updated_at);
`;

const FTS = `
CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
  chunk_id UNINDEXED,
  memory_id UNINDEXED,
  title,
  content,
  tags,
  tokenize = 'unicode61 remove_diacritics 2'
);
`;

export function openDatabase(filePath) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath, { allowExtension: true });
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');

  let vectorEngine = 'js-fallback';
  let vecVersion = null;
  try {
    sqliteVec.load(db);
    vecVersion = db.prepare('SELECT vec_version() AS version').get().version;
    vectorEngine = 'sqlite-vec';
    if (typeof db.enableLoadExtension === 'function') {
      db.enableLoadExtension(false);
    }
  } catch {
    vectorEngine = 'js-fallback';
    vecVersion = null;
  }

  db.exec(SCHEMA);
  try {
    db.exec(FTS);
  } catch {
    // FTS5 is optional: search still works on vectors.
  }

  return { db, filePath, vectorEngine, vecVersion, fts: hasFts(db) };
}

function hasFts(db) {
  const row = db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'memory_fts'").get();
  return Boolean(row);
}

export function ensureMeta(db, config) {
  const meta = db.prepare('SELECT schema_version, embedding_model, embedding_dimensions, embedding_encoding FROM memory_meta').get();
  if (!meta) {
    db.prepare(`
      INSERT INTO memory_meta (schema_version, embedding_model, embedding_dimensions, embedding_encoding)
      VALUES (1, ?, ?, 'float32le')
    `).run(config.model, config.dimensions);
    return;
  }
  if (meta.schema_version !== 1) {
    throw new Error(`unsupported schema ${meta.schema_version}`);
  }
  if (meta.embedding_model !== config.model || meta.embedding_dimensions !== config.dimensions) {
    throw new Error('embedding model or dimensions do not match the sidecar');
  }
}
