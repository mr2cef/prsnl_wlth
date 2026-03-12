#!/bin/sh
set -e

echo "Running migrations..."
npx prisma migrate deploy

echo "Seeding admin..."
node scripts/dist/seed-admin.js

echo "Starting server on :3000"
exec node server.js
