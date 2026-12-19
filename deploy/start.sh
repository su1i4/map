#!/usr/bin/env bash
# Запуск бэка и фронта в одном контейнере (бесплатный тариф Render — один сервис, один адрес).
# Бэк слушает 4000 внутри контейнера, Next — $PORT снаружи и проксирует /api на бэк.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEB_PORT="${PORT:-3000}"

cd "$ROOT/backend"
node dist/deploy/bootstrap.js            # миграции, уроки, задачи

PORT=4000 node dist/main.js &
API=$!
cd "$ROOT/frontend"
BACKEND_URL=http://127.0.0.1:4000 PORT="$WEB_PORT" npx next start -H 0.0.0.0 -p "$WEB_PORT" &
WEB=$!

trap 'kill $API $WEB 2>/dev/null' TERM INT
# если упал любой — выходим, хостинг перезапустит контейнер
wait -n $API $WEB
EXIT=$?
kill $API $WEB 2>/dev/null || true
exit $EXIT
