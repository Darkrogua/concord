import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { chunkText } from '../src/chunk.mjs';
import { loadConfig } from '../src/config.mjs';
import { openMemory } from '../src/memory.mjs';

function bagEmbedder(dimensions) {
  let calls = 0;
  const embed = async (texts) => {
    calls += 1;
    return texts.map((text) => {
      const vector = new Array(dimensions).fill(0);
      const grams = text.toLowerCase().replace(/\s+/g, ' ');
      for (let index = 0; index < grams.length - 2; index += 1) {
        const gram = grams.slice(index, index + 3);
        let hash = 0;
        for (const char of gram) {
          hash = (hash * 33 + char.codePointAt(0)) >>> 0;
        }
        vector[hash % dimensions] += 1;
      }
      const norm = Math.hypot(...vector) || 1;
      return vector.map((value) => value / norm);
    });
  };
  embed.calls = () => calls;
  return embed;
}

function openTestMemory(overrides = {}, embedder) {
  const dir = mkdtempSync(path.join(tmpdir(), 'concord-memory-'));
  const config = {
    ...loadConfig({}),
    model: 'test-model',
    dimensions: 32,
    maxItems: 10_000,
    maxContentBytes: 256 * 1024,
    maxDatabaseBytes: 250 * 1024 * 1024,
    chunkChars: 2400,
    chunkOverlapChars: 240,
    maxSearchLimit: 50,
    ...overrides,
  };
  const memory = openMemory({
    dir,
    id: 'f4c8e2a1-6b3d-4e90-9c17-8a2d5e0b1c34',
    config,
    embedder: embedder ?? bagEmbedder(config.dimensions),
  });
  return {
    memory,
    dir,
    close() {
      memory.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('chunks by graphemes and prefers a paragraph break', () => {
  const paragraph = `${'а'.repeat(400)}\n${'б'.repeat(400)}`;
  const chunks = chunkText(paragraph, 500, 50);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks[0].endsWith('\n') || chunks[0].includes('б') === false);
});

test('semantic search ranks a paraphrase above an unrelated fact', async () => {
  const ctx = openTestMemory({ dimensions: 128 });
  try {
    await ctx.memory.remember({
      content: 'Согласование документа проходит голосованием участников раздела.',
      tags: ['product'],
      source: { type: 'note' },
      metadata: { area: 'agreements' },
    });
    await ctx.memory.remember({
      content: 'Почтовый ящик Mailpit принимает письма на локальном порту.',
      tags: ['ops'],
      source: { type: 'note' },
    });
    const result = await ctx.memory.search({ query: 'как устроено голосование по документу' });
    assert.equal(result.vector_error, null);
    assert.ok(result.matches[0].content.includes('голосован'));
    assert.ok(result.matches[0].score > result.matches[1].score);
    assert.ok(result.matches[0].score >= 0 && result.matches[0].score <= 1);
  } finally {
    ctx.close();
  }
});

test('search falls back to FTS when embeddings fail', async () => {
  const ctx = openTestMemory({}, async () => {
    throw new Error('no key');
  });
  try {
    const saved = await ctx.memory.remember({ content: 'Уникальный токен кворум-раздела для полнотекста.' });
    assert.equal(saved.index_status, 'failed');
    const result = await ctx.memory.search({ query: 'кворум-раздела' });
    assert.equal(result.search_mode, 'text');
    assert.ok(result.vector_error);
    assert.equal(result.matches.length, 1);
    assert.equal(result.matches[0].memory_id, saved.id);
  } finally {
    ctx.close();
  }
});

test('remember is idempotent for the same content', async () => {
  const ctx = openTestMemory();
  try {
    const first = await ctx.memory.remember({ content: 'Один и тот же факт.' });
    const second = await ctx.memory.remember({ content: '  Один и тот же факт.  ' });
    assert.equal(second.duplicate, true);
    assert.equal(second.id, first.id);
    assert.equal(ctx.memory.list().total, 1);
  } finally {
    ctx.close();
  }
});

test('forget removes the fact, chunks and FTS rows', async () => {
  const ctx = openTestMemory();
  try {
    const saved = await ctx.memory.remember({ content: 'Факт, который нужно забыть насовсем.' });
    ctx.memory.forget(saved.id);
    assert.equal(ctx.memory.list().total, 0);
    assert.equal(ctx.memory.db.prepare('SELECT COUNT(*) AS total FROM memory_chunks').get().total, 0);
    if (ctx.memory.fts) {
      assert.equal(ctx.memory.db.prepare('SELECT COUNT(*) AS total FROM memory_fts').get().total, 0);
    }
    assert.throws(() => ctx.memory.get(saved.id), /не найдена/);
    const found = await ctx.memory.search({ query: 'забыть насовсем' });
    assert.equal(found.matches.length, 0);
  } finally {
    ctx.close();
  }
});

test('rememberMany embeds fifty facts in one batch', async () => {
  const embedder = bagEmbedder(32);
  const ctx = openTestMemory({}, embedder);
  try {
    const items = Array.from({ length: 50 }, (_, index) => ({ content: `Факт номер ${index} про согласование.` }));
    const saved = await ctx.memory.rememberMany(items);
    assert.equal(saved.items.length, 50);
    assert.equal(embedder.calls(), 1);
    assert.equal(ctx.memory.status().counts.memories, 50);
  } finally {
    ctx.close();
  }
});

test('filters tags, exclude_tags and min_score', async () => {
  const ctx = openTestMemory();
  try {
    await ctx.memory.remember({ content: 'Актуальный регламент согласования разделов.', tags: ['live'] });
    await ctx.memory.remember({ content: 'Устаревший регламент согласования разделов.', tags: ['live', 'obsolete'] });
    const result = await ctx.memory.search({
      query: 'регламент согласования',
      tags: ['live'],
      exclude_tags: ['obsolete'],
      min_score: 0.01,
    });
    assert.equal(result.matches.length, 1);
    assert.deepEqual(result.matches[0].tags, ['live']);
  } finally {
    ctx.close();
  }
});

test('quota rejects an extra fact and an oversized file', async () => {
  const items = openTestMemory({ maxItems: 1 });
  try {
    await items.memory.remember({ content: 'Первый факт квоты.' });
    await assert.rejects(
      () => items.memory.remember({ content: 'Второй факт квоты.' }),
      (error) => error.code === 'QUOTA',
    );
  } finally {
    items.close();
  }

  const file = openTestMemory({ maxDatabaseBytes: 1 });
  try {
    await assert.rejects(
      () => file.memory.remember({ content: 'Файл уже больше лимита.' }),
      (error) => error.code === 'QUOTA',
    );
    assert.equal(file.memory.list().total, 0);
  } finally {
    file.close();
  }
});

test('sidecar opens in plain sqlite without the vector extension', async () => {
  const ctx = openTestMemory();
  try {
    await ctx.memory.remember({ content: 'Файл читается обычным sqlite.' });
    const filePath = ctx.memory.filePath;
    ctx.memory.close();
    const db = new DatabaseSync(filePath);
    const memory = db.prepare('SELECT content FROM memories').get();
    const embedding = db.prepare('SELECT length(embedding) AS bytes, embedding_dimensions FROM memory_chunks').get();
    assert.equal(memory.content, 'Файл читается обычным sqlite.');
    assert.equal(embedding.embedding_dimensions, 32);
    assert.equal(embedding.bytes, 32 * 4);
    const meta = db.prepare('SELECT schema_version, embedding_encoding FROM memory_meta').get();
    assert.equal(meta.schema_version, 1);
    assert.equal(meta.embedding_encoding, 'float32le');
    db.close();
  } finally {
    rmSync(ctx.dir, { recursive: true, force: true });
  }
});
