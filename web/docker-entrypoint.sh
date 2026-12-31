#!/bin/sh
set -e
mkdir -p /app/data/uploads
npx prisma migrate deploy
npx prisma db seed
exec npm run start -- --hostname 0.0.0.0 --port 3000
