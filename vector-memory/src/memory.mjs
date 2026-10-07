import { createHash, randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { chunkText } from './chunk.mjs';
import { blobToFloats, cosineDistance, embedTexts, floatsToBlob } from './embed.mjs';
import { MemoryError } from './errors.mjs';
import { ensureMeta, memoryFilePath, openDatabase } from './sqlite.mjs';

const SOURCE_TYPES = new Set(['repository', 'kaiten', 'act', 'url', 'note']);

function now() {
  return new Date().toISOString();
}

function contentHash(content) {
  return createHash('sha256').update(content).digest('hex');
}

function parseJson(value, fallback) {
  if (value == null || value === '') {
    return fallback;
  }
  return JSON.parse(value);
}

function memoryRow(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    source: parseJson(row.source_json, null),
    tags: parseJson(row.tags_json, []),
    metadata: parseJson(row.metadata_json, {}),
    content_hash: row.content_hash,
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function normalizeFact(input) {
  const content = String(input.content ?? '').trim();
  if (!content) {
    throw new MemoryError('VALIDATION', 'content не может быть пустым');
  }
  const title = input.title == null ? null : String(input.title).trim();
  if (title && title.length > 255) {
    throw new MemoryError('VALIDATION', 'title длиннее 255 символов');
  }
  const tags = normalizeTags(input.tags);
  const source = normalizeSource(input.source);
  const metadata = input.metadata == null ? {} : input.metadata;
  if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new MemoryError('VALIDATION', 'metadata должен быть объектом');
  }
  return {
    content,
    title: title || null,
    tags,
    source,
    metadata,
    createdBy: input.created_by ?? null,
  };
}

function normalizeTags(tags) {
  if (tags == null) {
    return [];
  }
  if (!Array.isArray(tags)) {
    throw new MemoryError('VALIDATION', 'tags должен быть массивом');
  }
  if (tags.length > 20) {
    throw new MemoryError('VALIDATION', 'не больше 20 тегов');
  }
  return tags.map((tag) => {
    const value = String(tag).trim();
    if (!value || value.length > 60) {
      throw new MemoryError('VALIDATION', 'тег пустой или длиннее 60 символов');
    }
    return value;
  });
}

function normalizeSource(source) {
  if (source == null || source === '') {
    return null;
  }
  if (typeof source !== 'object' || Array.isArray(source)) {
    throw new MemoryError('VALIDATION', 'source должен быть объектом');
  }
  if (!SOURCE_TYPES.has(source.type)) {
    throw new MemoryError('VALIDATION', 'неизвестный source.type');
  }
  return source;
}

function assertContentSize(content, maxBytes) {
  if (Buffer.byteLength(content) > maxBytes) {
    throw new MemoryError('QUOTA', 'content превышает лимит', 413);
  }
}

export class VectorMemory {
  constructor(options) {
    this.config = options.config;
    this.embedder = options.embedder ?? ((texts) => embedTexts(texts, this.config));
    const filePath = memoryFilePath(options.dir ?? this.config.dir, options.id ?? this.config.id);
    const opened = openDatabase(filePath);
    this.db = opened.db;
    this.filePath = opened.filePath;
    this.vectorEngine = opened.vectorEngine;
    this.vecVersion = opened.vecVersion;
    this.fts = opened.fts;
    ensureMeta(this.db, this.config);
  }

  close() {
    this.db.close();
  }

  status() {
    const counts = this.db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM memories) AS memories,
        (SELECT COUNT(*) FROM memory_chunks) AS chunks,
        (SELECT COUNT(*) FROM memory_chunks WHERE index_status = 'indexed') AS indexed,
        (SELECT COUNT(*) FROM memory_chunks WHERE index_status = 'pending') AS pending,
        (SELECT COUNT(*) FROM memory_chunks WHERE index_status = 'failed') AS failed
    `).get();

    return {
      schema_version: 1,
      embedding_model: this.config.model,
      embedding_dimensions: this.config.dimensions,
      embedding_encoding: 'float32le',
      vector_engine: this.vectorEngine,
      vec_version: this.vecVersion,
      fts: this.fts,
      counts,
      size_bytes: this.fileSize(),
      quota: {
        max_items: this.config.maxItems,
        max_content_bytes: this.config.maxContentBytes,
        max_database_bytes: this.config.maxDatabaseBytes,
      },
    };
  }

  async remember(input) {
    const fact = normalizeFact(input);
    assertContentSize(fact.content, this.config.maxContentBytes);
    const hash = contentHash(fact.content);
    const existing = this.findByHash(hash);
    if (existing) {
      return { id: existing.id, duplicate: true, index_status: this.indexSummary(existing.id) };
    }
    this.assertItemQuota(1);
    this.assertDatabaseQuota();
    const id = randomUUID();
    const stamp = now();
    this.insertMemory(id, fact, hash, stamp, stamp);
    await this.indexPending();
    return { id, duplicate: false, index_status: this.indexSummary(id) };
  }

  async rememberMany(items) {
    if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
      throw new MemoryError('VALIDATION', 'remember_many принимает от 1 до 50 записей');
    }
    const prepared = items.map((item) => {
      const fact = normalizeFact(item);
      assertContentSize(fact.content, this.config.maxContentBytes);
      return { fact, hash: contentHash(fact.content) };
    });
    const newHashes = new Set();
    for (const item of prepared) {
      if (!this.findByHash(item.hash) && !newHashes.has(item.hash)) {
        newHashes.add(item.hash);
      }
    }
    this.assertItemQuota(newHashes.size);
    this.assertDatabaseQuota();

    const results = [];
    const seen = new Set();
    for (const item of prepared) {
      const existing = this.findByHash(item.hash);
      if (existing || seen.has(item.hash)) {
        const id = existing?.id ?? results.find((row) => row.content_hash === item.hash)?.id;
        results.push({ id, duplicate: true, content_hash: item.hash });
        continue;
      }
      const id = randomUUID();
      const stamp = now();
      this.insertMemory(id, item.fact, item.hash, stamp, stamp);
      seen.add(item.hash);
      results.push({ id, duplicate: false, content_hash: item.hash });
    }
    await this.indexPending();
    return {
      items: results.map((row) => ({
        id: row.id,
        duplicate: row.duplicate,
        index_status: this.indexSummary(row.id),
      })),
    };
  }

  async update(id, patch) {
    const current = this.requireMemory(id);
    const next = normalizeFact({
      content: patch.content ?? current.content,
      title: patch.title === undefined ? current.title : patch.title,
      tags: patch.tags === undefined ? current.tags : patch.tags,
      source: patch.source === undefined ? current.source : patch.source,
      metadata: patch.metadata === undefined ? current.metadata : patch.metadata,
      created_by: current.created_by,
    });
    assertContentSize(next.content, this.config.maxContentBytes);
    const hash = contentHash(next.content);
    if (hash !== current.content_hash) {
      const clash = this.findByHash(hash);
      if (clash && clash.id !== id) {
        throw new MemoryError('DUPLICATE', 'такой content уже есть', 409);
      }
    }
    const stamp = now();
    this.db.prepare(`
      UPDATE memories
      SET title = ?, content = ?, source_json = ?, tags_json = ?, metadata_json = ?, content_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(
      next.title,
      next.content,
      next.source ? JSON.stringify(next.source) : null,
      JSON.stringify(next.tags),
      JSON.stringify(next.metadata),
      hash,
      stamp,
      id,
    );

    if (hash !== current.content_hash) {
      this.deleteChunks(id);
      this.insertChunks(id, next);
      await this.indexPending();
    } else {
      this.rewriteFts(id);
    }
    return this.get(id);
  }

  forget(id) {
    this.requireMemory(id);
    this.deleteChunks(id);
    this.db.prepare('DELETE FROM memories WHERE id = ?').run(id);
    return { id, deleted: true };
  }

  get(id) {
    const row = this.requireMemory(id);
    const chunks = this.db.prepare(`
      SELECT id, chunk_index, index_status, index_error
      FROM memory_chunks
      WHERE memory_id = ?
      ORDER BY chunk_index
    `).all(id);
    return { ...memoryRow(row), chunks };
  }

  list({ limit = 20, offset = 0 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const rows = this.db.prepare(`
      SELECT * FROM memories
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `).all(safeLimit, safeOffset);
    const total = this.db.prepare('SELECT COUNT(*) AS total FROM memories').get().total;
    return { items: rows.map(memoryRow), limit: safeLimit, offset: safeOffset, total };
  }

  async search(input) {
    const query = String(input.query ?? '').trim();
    if (!query) {
      throw new MemoryError('VALIDATION', 'query не может быть пустым');
    }
    const limit = Math.min(Math.max(Number(input.limit ?? 8) || 8, 1), this.config.maxSearchLimit);
    const candidateLimit = Math.min(200, Math.max(20, limit * 5));
    let vectorError = null;
    let queryVector = null;
    try {
      const [vector] = await this.embedder([query]);
      if (!Array.isArray(vector) || vector.length !== this.config.dimensions) {
        throw new MemoryError('EMBEDDING_UNAVAILABLE', 'размерность эмбеддинга не совпала', 503);
      }
      queryVector = vector;
    } catch (error) {
      vectorError = error.message;
    }

    const vectorHits = queryVector ? this.vectorCandidates(queryVector, candidateLimit) : [];
    const textHits = this.textCandidates(query, candidateLimit);
    const searchMode = vectorError ? 'text' : (textHits.length && vectorHits.length ? 'hybrid' : (vectorHits.length ? 'vector' : 'text'));
    const ranked = this.fuse(vectorHits, textHits)
      .map((hit) => this.decorate(hit))
      .filter((hit) => this.passesFilters(hit, input));

    ranked.sort((left, right) => right.score - left.score || right.fusion_score - left.fusion_score);

    return {
      search_mode: searchMode,
      vector_error: vectorError,
      matches: ranked.filter((hit) => input.min_score == null || hit.score >= Number(input.min_score)).slice(0, limit),
    };
  }

  async reindex({ force = false } = {}) {
    if (force) {
      this.db.prepare(`
        UPDATE memory_chunks
        SET embedding = NULL, embedding_model = NULL, embedding_dimensions = NULL, index_status = 'pending', index_error = NULL
      `).run();
    } else {
      this.db.prepare(`
        UPDATE memory_chunks
        SET index_status = 'pending', index_error = NULL
        WHERE index_status = 'failed'
      `).run();
    }
    await this.indexPending();
    return this.status();
  }

  insertMemory(id, fact, hash, createdAt, updatedAt) {
    this.db.prepare(`
      INSERT INTO memories (id, title, content, source_json, tags_json, metadata_json, content_hash, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      fact.title,
      fact.content,
      fact.source ? JSON.stringify(fact.source) : null,
      JSON.stringify(fact.tags),
      JSON.stringify(fact.metadata),
      hash,
      fact.createdBy,
      createdAt,
      updatedAt,
    );
    this.insertChunks(id, fact);
  }

  insertChunks(memoryId, fact) {
    const parts = chunkText(fact.content, this.config.chunkChars, this.config.chunkOverlapChars);
    const insert = this.db.prepare(`
      INSERT INTO memory_chunks (memory_id, chunk_index, content, index_status)
      VALUES (?, ?, ?, 'pending')
    `);
    for (let index = 0; index < parts.length; index += 1) {
      const info = insert.run(memoryId, index, parts[index]);
      this.insertFts(Number(info.lastInsertRowid), memoryId, fact.title, parts[index], fact.tags);
    }
  }

  async indexPending() {
    for (;;) {
      const batch = this.db.prepare(`
        SELECT id, content FROM memory_chunks
        WHERE index_status = 'pending'
        ORDER BY id
        LIMIT 64
      `).all();
      if (batch.length === 0) {
        return;
      }
      try {
        const vectors = await this.embedder(batch.map((row) => row.content));
        if (!Array.isArray(vectors) || vectors.length !== batch.length || vectors.some((vector) => !Array.isArray(vector) || vector.length !== this.config.dimensions)) {
          this.markFailed(batch, 'размерность эмбеддинга не совпала');
          continue;
        }
        const update = this.db.prepare(`
          UPDATE memory_chunks
          SET embedding = ?, embedding_model = ?, embedding_dimensions = ?, index_status = 'indexed', index_error = NULL
          WHERE id = ?
        `);
        batch.forEach((row, index) => {
          update.run(floatsToBlob(vectors[index]), this.config.model, this.config.dimensions, row.id);
        });
      } catch (error) {
        this.markFailed(batch, error.message);
      }
    }
  }

  markFailed(batch, message) {
    const update = this.db.prepare(`
      UPDATE memory_chunks SET index_status = 'failed', index_error = ? WHERE id = ?
    `);
    for (const row of batch) {
      update.run(String(message).slice(0, 500), row.id);
    }
  }

  vectorCandidates(queryVector, limit) {
    const blob = floatsToBlob(queryVector);
    if (this.vectorEngine === 'sqlite-vec') {
      try {
        return this.db.prepare(`
          SELECT id AS chunk_id, memory_id, vec_distance_cosine(embedding, ?) AS distance
          FROM memory_chunks
          WHERE index_status = 'indexed' AND embedding_model = ? AND embedding IS NOT NULL
          ORDER BY distance ASC
          LIMIT ?
        `).all(blob, this.config.model, limit).map((row) => ({
          chunk_id: row.chunk_id,
          memory_id: row.memory_id,
          distance: row.distance,
        }));
      } catch {
        // Fall through to the JS cosine scan.
      }
    }

    const rows = this.db.prepare(`
      SELECT id AS chunk_id, memory_id, embedding
      FROM memory_chunks
      WHERE index_status = 'indexed' AND embedding_model = ? AND embedding IS NOT NULL
    `).all(this.config.model);
    return rows
      .map((row) => ({
        chunk_id: row.chunk_id,
        memory_id: row.memory_id,
        distance: cosineDistance(queryVector, blobToFloats(row.embedding)),
      }))
      .sort((left, right) => left.distance - right.distance)
      .slice(0, limit);
  }

  textCandidates(query, limit) {
    if (!this.fts) {
      return [];
    }
    const match = ftsQuery(query);
    if (!match) {
      return [];
    }
    try {
      return this.db.prepare(`
        SELECT chunk_id, memory_id, bm25(memory_fts) AS rank_score
        FROM memory_fts
        WHERE memory_fts MATCH ?
        ORDER BY rank_score ASC
        LIMIT ?
      `).all(match, limit).map((row) => ({
        chunk_id: Number(row.chunk_id),
        memory_id: row.memory_id,
      }));
    } catch {
      return [];
    }
  }

  fuse(vectorHits, textHits) {
    const byChunk = new Map();
    vectorHits.forEach((hit, rank) => {
      byChunk.set(hit.chunk_id, {
        chunk_id: hit.chunk_id,
        memory_id: hit.memory_id,
        distance: hit.distance,
        semantic_score: clamp(1 - hit.distance, 0, 1),
        text_score: null,
        vector_rank: rank,
        text_rank: null,
      });
    });
    textHits.forEach((hit, rank) => {
      const row = byChunk.get(hit.chunk_id) ?? {
        chunk_id: hit.chunk_id,
        memory_id: hit.memory_id,
        distance: null,
        semantic_score: null,
        vector_rank: null,
        text_rank: null,
      };
      row.text_rank = rank;
      row.text_score = 1 / (rank + 1);
      byChunk.set(hit.chunk_id, row);
    });

    const maxFusion = (1 + 0.85) / 61;
    return [...byChunk.values()].map((row) => {
      let fusion = 0;
      if (row.vector_rank != null) {
        fusion += 1 / (60 + row.vector_rank + 1);
      }
      if (row.text_rank != null) {
        fusion += 0.85 / (60 + row.text_rank + 1);
      }
      const rrfNorm = fusion / maxFusion;
      let score;
      if (row.vector_rank != null && row.text_rank != null) {
        score = 0.8 * (0.75 * row.semantic_score + 0.25 * row.text_score) + 0.2 * rrfNorm;
      } else if (row.vector_rank != null) {
        score = row.semantic_score;
      } else {
        score = row.text_score;
      }
      return { ...row, fusion_score: fusion, score };
    });
  }

  decorate(hit) {
    const memory = this.db.prepare('SELECT * FROM memories WHERE id = ?').get(hit.memory_id);
    const chunk = this.db.prepare('SELECT content FROM memory_chunks WHERE id = ?').get(hit.chunk_id);
    const view = memoryRow(memory);
    return {
      memory_id: view.id,
      chunk_id: hit.chunk_id,
      title: view.title,
      content: chunk?.content ?? '',
      tags: view.tags,
      source: view.source,
      metadata: view.metadata,
      updated_at: view.updated_at,
      score: hit.score,
      distance: hit.distance,
      semantic_score: hit.semantic_score,
      text_score: hit.text_score,
      fusion_score: hit.fusion_score,
    };
  }

  passesFilters(hit, input) {
    const required = input.tags ?? [];
    if (required.some((tag) => !hit.tags.includes(tag))) {
      return false;
    }
    const excluded = input.exclude_tags ?? [];
    if (excluded.some((tag) => hit.tags.includes(tag))) {
      return false;
    }
    const sourceTypes = input.source_types ?? (input.source_type ? [input.source_type] : []);
    if (sourceTypes.length && !sourceTypes.includes(hit.source?.type)) {
      return false;
    }
    if (input.metadata && typeof input.metadata === 'object') {
      for (const [key, value] of Object.entries(input.metadata)) {
        if (hit.metadata?.[key] !== value) {
          return false;
        }
      }
    }
    if (input.updated_after && hit.updated_at < input.updated_after) {
      return false;
    }
    if (input.updated_before && hit.updated_at > input.updated_before) {
      return false;
    }
    return true;
  }

  findByHash(hash) {
    return this.db.prepare('SELECT * FROM memories WHERE content_hash = ?').get(hash) ?? null;
  }

  requireMemory(id) {
    const row = this.db.prepare('SELECT * FROM memories WHERE id = ?').get(id);
    if (!row) {
      throw new MemoryError('NOT_FOUND', 'запись не найдена', 404);
    }
    return row;
  }

  indexSummary(id) {
    const rows = this.db.prepare('SELECT index_status FROM memory_chunks WHERE memory_id = ?').all(id);
    if (rows.some((row) => row.index_status === 'failed')) {
      return 'failed';
    }
    if (rows.some((row) => row.index_status === 'pending')) {
      return 'pending';
    }
    return 'indexed';
  }

  assertItemQuota(incoming) {
    if (incoming <= 0) {
      return;
    }
    const count = this.db.prepare('SELECT COUNT(*) AS total FROM memories').get().total;
    if (count + incoming > this.config.maxItems) {
      throw new MemoryError('QUOTA', 'превышен лимит записей', 413);
    }
  }

  assertDatabaseQuota() {
    if (this.fileSize() > this.config.maxDatabaseBytes) {
      throw new MemoryError('QUOTA', 'превышен размер файла памяти', 413);
    }
  }

  fileSize() {
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    return statSync(this.filePath).size;
  }

  deleteChunks(memoryId) {
    const chunks = this.db.prepare('SELECT id FROM memory_chunks WHERE memory_id = ?').all(memoryId);
    if (this.fts) {
      const remove = this.db.prepare('DELETE FROM memory_fts WHERE chunk_id = ?');
      for (const chunk of chunks) {
        remove.run(chunk.id);
      }
    }
    this.db.prepare('DELETE FROM memory_chunks WHERE memory_id = ?').run(memoryId);
  }

  rewriteFts(memoryId) {
    if (!this.fts) {
      return;
    }
    const memory = this.requireMemory(memoryId);
    const fact = memoryRow(memory);
    this.deleteFtsOnly(memoryId);
    const chunks = this.db.prepare('SELECT id, content FROM memory_chunks WHERE memory_id = ?').all(memoryId);
    for (const chunk of chunks) {
      this.insertFts(chunk.id, memoryId, fact.title, chunk.content, fact.tags);
    }
  }

  deleteFtsOnly(memoryId) {
    const chunks = this.db.prepare('SELECT id FROM memory_chunks WHERE memory_id = ?').all(memoryId);
    const remove = this.db.prepare('DELETE FROM memory_fts WHERE chunk_id = ?');
    for (const chunk of chunks) {
      remove.run(chunk.id);
    }
  }

  insertFts(chunkId, memoryId, title, content, tags) {
    if (!this.fts) {
      return;
    }
    this.db.prepare(`
      INSERT INTO memory_fts (chunk_id, memory_id, title, content, tags)
      VALUES (?, ?, ?, ?, ?)
    `).run(chunkId, memoryId, title ?? '', content, tags.join(' '));
  }
}

function ftsQuery(text) {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}_-]+/gu) ?? [];
  const unique = [];
  for (const token of tokens) {
    if (token.length <= 1 || unique.includes(token)) {
      continue;
    }
    unique.push(token);
    if (unique.length >= 12) {
      break;
    }
  }
  if (unique.length === 0) {
    return null;
  }
  return unique.map((token) => `"${token}"*`).join(' OR ');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function openMemory(options) {
  return new VectorMemory(options);
}
