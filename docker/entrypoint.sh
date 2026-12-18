#!/bin/sh
# Applies pending migrations, then starts the server. The first admin is
# created by the server itself on an empty database (src/lib/startup.ts).
set -e

(cd /migrate && node node_modules/prisma/build/index.js migrate deploy)

exec node /app/server.js
