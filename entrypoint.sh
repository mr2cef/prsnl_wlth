#!/bin/sh
set -e

echo "Running migrations..."
node node_modules/prisma/build/index.js migrate deploy

echo "Seeding admin..."
node node_modules/tsx/dist/cli.mjs scripts/seed-admin.ts

echo "Starting server on :3000"
exec node server.js
