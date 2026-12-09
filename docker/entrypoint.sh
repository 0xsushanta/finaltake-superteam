#!/bin/sh
set -e

echo "==> Waiting for PostgreSQL to be ready..."
until node -e "
  const net = require('net');
  const client = new net.Socket();
  client.connect(5432, 'postgres', () => { client.destroy(); process.exit(0); });
  client.on('error', () => { process.exit(1); });
" 2>/dev/null; do
  echo "    PostgreSQL is not ready yet, retrying in 2s..."
  sleep 2
done
echo "==> PostgreSQL is ready."

echo "==> Running Prisma migrations..."
cd /app
npx prisma migrate deploy --config prisma.config.ts
cd /app

echo "==> Starting Finaltake server..."
exec node --import tsx server.ts
