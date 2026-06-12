#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/restart-server.sh [PORT]
# Defaults to port 3000
PORT="${1:-3000}"

PID=$(lsof -ti tcp:$PORT || true)
if [ -n "$PID" ]; then
  echo "Matando proceso $PID en el puerto $PORT"
  kill -9 "$PID" || true
fi

echo "Iniciando servidor de desarrollo (npm run dev)"
exec npm run dev
