import { createServer } from 'node:http';
import { loadConfig } from './config.mjs';
import { handleRequest } from './http.mjs';
import { openMemory } from './memory.mjs';

const config = loadConfig();
const memory = openMemory({ config });
const server = createServer((request, response) => {
  handleRequest(memory, request, response, config.token);
});

server.listen(config.port, '0.0.0.0', () => {
  process.stdout.write(`vector-memory listening on ${config.port} engine=${memory.vectorEngine}\n`);
});
