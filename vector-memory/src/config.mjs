export function loadConfig(env = process.env) {
  const number = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    apiBase: String(env.ROUTERAI_API_BASE || 'https://routerai.ru/api/v1').replace(/\/$/, ''),
    apiKey: env.ROUTERAI_API_KEY || '',
    model: env.VECTOR_MEMORY_MODEL || 'baai/bge-m3',
    dimensions: number(env.VECTOR_MEMORY_DIMENSIONS, 1024),
    timeoutMs: number(env.VECTOR_MEMORY_TIMEOUT_MS, 30_000),
    maxItems: number(env.VECTOR_MEMORY_MAX_ITEMS, 10_000),
    maxContentBytes: number(env.VECTOR_MEMORY_MAX_CONTENT_BYTES, 256 * 1024),
    maxDatabaseBytes: number(env.VECTOR_MEMORY_MAX_DATABASE_BYTES, 250 * 1024 * 1024),
    chunkChars: number(env.VECTOR_MEMORY_CHUNK_CHARS, 2400),
    chunkOverlapChars: number(env.VECTOR_MEMORY_CHUNK_OVERLAP_CHARS, 240),
    maxSearchLimit: number(env.VECTOR_MEMORY_MAX_SEARCH_LIMIT, 50),
    dir: env.VECTOR_MEMORY_DIR || '/data',
    id: env.VECTOR_MEMORY_ID || 'f4c8e2a1-6b3d-4e90-9c17-8a2d5e0b1c34',
    token: env.VECTOR_MEMORY_TOKEN || '',
    port: number(env.PORT, 8090),
  };
}
