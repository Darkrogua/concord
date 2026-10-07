import { MemoryError } from './errors.mjs';

export async function handleRequest(memory, request, response, token) {
  if (token && request.headers.authorization !== `Bearer ${token}`) {
    return send(response, 401, { error: { code: 'UNAUTHORIZED', message: 'нужен токен' } });
  }

  const url = new URL(request.url, 'http://vector-memory.local');
  const { pathname } = url;

  try {
    if (request.method === 'GET' && pathname === '/health') {
      return send(response, 200, { ok: true });
    }
    if (request.method === 'GET' && pathname === '/memory') {
      return send(response, 200, memory.status());
    }
    if (request.method === 'GET' && pathname === '/memory/items') {
      return send(response, 200, memory.list({
        limit: url.searchParams.get('limit'),
        offset: url.searchParams.get('offset'),
      }));
    }
    const itemMatch = pathname.match(/^\/memory\/items\/([^/]+)$/);
    if (request.method === 'GET' && itemMatch) {
      return send(response, 200, memory.get(decodeURIComponent(itemMatch[1])));
    }
    if (request.method === 'POST' && pathname === '/memory/search') {
      return send(response, 200, await memory.search(await readJson(request)));
    }
    if (request.method === 'POST' && pathname === '/memory/items') {
      const created = await memory.remember(await readJson(request));
      return send(response, created.duplicate ? 200 : 201, created);
    }
    if (request.method === 'POST' && pathname === '/memory/items/bulk') {
      const body = await readJson(request);
      return send(response, 201, await memory.rememberMany(body.items));
    }
    if (request.method === 'PATCH' && itemMatch) {
      return send(response, 200, await memory.update(decodeURIComponent(itemMatch[1]), await readJson(request)));
    }
    if (request.method === 'DELETE' && itemMatch) {
      if (url.searchParams.get('confirm') !== '1') {
        throw new MemoryError('VALIDATION', 'удаление требует confirm=1');
      }
      return send(response, 200, memory.forget(decodeURIComponent(itemMatch[1])));
    }
    if (request.method === 'POST' && pathname === '/memory/reindex') {
      const body = await readJson(request);
      return send(response, 200, await memory.reindex({ force: Boolean(body.force) }));
    }
    return send(response, 404, { error: { code: 'NOT_FOUND', message: 'маршрут не найден' } });
  } catch (error) {
    const status = error.status || 500;
    const code = error.code || 'INTERNAL';
    return send(response, status, { error: { code, message: error.message } });
  }
}

function send(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new MemoryError('QUOTA', 'тело запроса слишком большое', 413));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new MemoryError('VALIDATION', 'некорректный JSON'));
      }
    });
    request.on('error', reject);
  });
}
