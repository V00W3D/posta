#!/usr/bin/env bash
# dev.sh — levanta el backend matando al servidor previo del puerto.
# Evita el "Address already in use" cuando quedó un posta-backend colgado.
set -euo pipefail
cd "$(dirname "$0")"
fuser -k 8080/tcp 2>/dev/null || true
exec cargo run "$@"
