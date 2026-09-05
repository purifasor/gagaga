#!/usr/bin/env bash
cd "$(dirname "$0")"
PORT="${PORT:-8080}"
echo "NEST — open http://127.0.0.1:${PORT}/index.html"
python3 -m http.server "$PORT" --bind 0.0.0.0
