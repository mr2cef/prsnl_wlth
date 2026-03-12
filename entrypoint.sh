#!/bin/sh
set -e

echo "Running migrations..."
node node_modules/prisma/build/index.js migrate deploy

echo "Seeding admin..."
node scripts/dist/seed-admin.js

echo "Starting server on :3000"
exec node server.js
