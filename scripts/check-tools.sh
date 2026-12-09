#!/bin/bash
# Quick check that the tools for CineVerse are installed and ready.
# Run it from the project folder: bash scripts/check-tools.sh

for tool in git node npm docker; do
  if command -v "$tool" >/dev/null 2>&1; then
    echo "OK      $tool: $("$tool" --version 2>&1 | head -n 1)"
  else
    echo "MISSING $tool is not installed"
  fi
done

if docker info >/dev/null 2>&1; then
  echo "OK      Docker engine is running"
  if docker ps --format '{{.Names}}' | grep -q '^cineverse-oracle$'; then
    echo "OK      Oracle container is running"
  else
    echo "INFO    Oracle container is not running (run: docker compose up -d)"
  fi
else
  echo "FAIL    Docker engine is not running (open Docker Desktop and wait)"
fi

[ -f .env ] && echo "OK      .env found" || echo "FAIL    .env missing (run: cp .env.example .env)"
[ -f server/.env ] && echo "OK      server/.env found" || echo "FAIL    server/.env missing (run: cp server/.env.example server/.env)"
[ -d server/node_modules ] && echo "OK      server packages installed" || echo "FAIL    run: cd server && npm install"
[ -d client/node_modules ] && echo "OK      client packages installed" || echo "FAIL    run: cd client && npm install"