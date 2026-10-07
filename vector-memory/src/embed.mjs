import { MemoryError } from './errors.mjs';

export function floatsToBlob(values) {
  const buffer = Buffer.alloc(values.length * 4);
  for (let index = 0; index < values.length; index += 1) {
    buffer.writeFloatLE(values[index], index * 4);
  }
  return buffer;
}

export function blobToFloats(blob) {
  const buffer = Buffer.from(blob);
  const values = new Array(buffer.length / 4);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = buffer.readFloatLE(index * 4);
  }
  return values;
}

export function cosineDistance(left, right) {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  const norm = Math.sqrt(leftNorm) * Math.sqrt(rightNorm);
  if (!norm) {
    return 1;
  }
  return 1 - (dot / norm);
}

export async function embedTexts(texts, config) {
  if (!config.apiKey) {
    throw new MemoryError('EMBEDDING_UNAVAILABLE', 'Нет ключа эмбеддингов', 503);
  }

  let lastError = new Error('embeddings failed');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(`${config.apiBase}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          input: texts,
          encoding_format: 'float',
        }),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      const rows = [...(payload.data ?? [])].sort((left, right) => left.index - right.index);
      if (rows.length !== texts.length) {
        throw new Error('embedding batch size mismatch');
      }
      return rows.map((row) => row.embedding);
    } catch (error) {
      lastError = error;
    }
  }

  throw new MemoryError('EMBEDDING_UNAVAILABLE', lastError.message, 503);
}
