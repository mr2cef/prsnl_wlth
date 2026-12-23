#!/bin/sh
# Applies pending migrations, then starts the server. The first admin is
# created by the server itself on an empty database (src/lib/startup.ts).
set -e

db="${DATABASE_URL#file:}"
migrate_dir="${MIGRATE_DIR:-/migrate}"
app_dir="${APP_DIR:-/app}"

migrate() {
  (cd "$migrate_dir" && node node_modules/prisma/build/index.js migrate deploy)
}

# Moves the database with the files SQLite may keep next to it
move_db() {
  for suffix in "" -journal -wal -shm; do
    rm -f "$2$suffix"
    if [ -f "$1$suffix" ]; then mv "$1$suffix" "$2$suffix"; fi
  done
}

# A restore prepared in the app (src/lib/backup/database.ts) replaces the database. The old
# one stays as depot.db-before-restore, and comes back if the backup cannot be migrated.
if [ -f "$db-restore" ]; then
  echo "[restore] Replacing the database with the backup"
  # Missing if the container stopped between the two moves; then it is already kept
  if [ -f "$db" ]; then move_db "$db" "$db-before-restore"; fi
  mv "$db-restore" "$db"
  if ! migrate; then
    echo "[restore] The backup cannot be used, going back to the previous database" >&2
    move_db "$db" "$db-restore-failed"
    move_db "$db-before-restore" "$db"
    migrate
  fi
else
  migrate
fi

exec node "$app_dir/server.js"
