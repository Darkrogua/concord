FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV VECTOR_MEMORY_DIR=/data
EXPOSE 8090

CMD ["node", "src/server.mjs"]
