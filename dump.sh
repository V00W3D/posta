#!/usr/bin/env bash
#
# dump.sh — genera un único markdown con todo el proyecto Posta, optimizado
# para auditoría con IAs. Shell puro, sin Python.
#
# Uso:  ./dump.sh          → genera ./dump.md
#       ./dump.sh otro.md  → genera ./otro.md
#
# FUENTE DE LISTADO: git ls-files — instantáneo y exacto (solo código
# trackeado; nada de target/, node_modules/, .svelte-kit/, build/ ni .env,
# que nunca se trackean). El dump mismo queda excluido por nombre.

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
OUT="${1:-dump.md}"

# bytes → texto compacto
hr() {
  local b=$1
  if   [ "$b" -ge 1048576 ]; then printf '%d.%dM' "$((b/1048576))" "$(((b%1048576)*10/1048576))"
  elif [ "$b" -ge 1024 ];    then printf '%d.%dK' "$((b/1024))"    "$(((b%1024)*10/1024))"
  else printf '%dB' "$b"; fi
}

# Ruta del binario compilado (métrica de "último build")
BIN="backend/target/debug/posta-backend"
ULTIMO_BUILD="sin compilado"
[ -x "$BIN" ] && ULTIMO_BUILD=$(stat -c '%y' "$BIN" | cut -d. -f1)

# --- Archivos incluidos (trackeados por git, sin binarios ni secretos) ---
# .env.example SÍ entra (plantilla sin secretos); .env y *.local, nunca.
mapfile -t RAW_FILES < <(
  git ls-files -z | tr '\0' '\n' \
    | grep -v -E '(^|/)\.env$' \
    | grep -v -E '\.env\.local$' \
    | grep -v -E '(^|/)\.gitignore$' \
    | grep -v -E '(^|/)(bun\.lock|bun\.lockb|Cargo\.lock|package-lock\.json)$' \
    | grep -v -E '(^|/)tasks\.md$' \
    | grep -v -E '(^|/)split-tasks\.ts$' \
    | grep -v -E '(^|/)drizzle/meta/.*\.json$' \
    | grep -v -E "^$OUT\$" \
    | grep -v -E '\.(png|jpe?g|gif|webp|bmp|avif|svg|ico|icns|pdf|woff2?|ttf|otf|eot|mp3|mp4|webm|ogg|wav|zip|gz|tar|db|sqlite)$' \
    | LC_ALL=C sort
)

FILES=()
for f in "${RAW_FILES[@]}"; do
  [ -f "$f" ] && FILES+=("$f")
done

TOTAL_FILES=${#FILES[@]}
TOTAL_LINES=0
TOTAL_BYTES=0
declare -A DIR_COUNT DIR_BYTES
for f in "${FILES[@]}"; do
  d="$(dirname "$f")"
  b=$(wc -c < "$f")
  l=$(wc -l < "$f")
  DIR_COUNT["$d"]=$(( ${DIR_COUNT["$d"]:-0} + 1 ))
  DIR_BYTES["$d"]=$(( ${DIR_BYTES["$d"]:-0} + b ))
  TOTAL_LINES=$(( TOTAL_LINES + l ))
  TOTAL_BYTES=$(( TOTAL_BYTES + b ))
done

PESO_TARGET=0
if [ -d "backend/target" ]; then
  PESO_TARGET=$(du -sb --exclude=node_modules backend/target 2>/dev/null | cut -f1 || echo 0)
elif [ -d "target" ]; then
  PESO_TARGET=$(du -sb --exclude=node_modules target 2>/dev/null | cut -f1 || echo 0)
fi

PESO_NODEMOD=0
if [ -d "frontend/node_modules" ]; then
  PESO_NODEMOD=$(du -sb --exclude=.git frontend/node_modules 2>/dev/null | cut -f1 || echo 0)
fi

PESO_GIT=0
if [ -d ".git" ]; then
  PESO_GIT=$(du -sb .git 2>/dev/null | cut -f1 || echo 0)
fi

PESO_PROYECTO=$(du -sb --exclude=node_modules --exclude=target --exclude=.git --exclude="$OUT" . 2>/dev/null | cut -f1 || echo "$TOTAL_BYTES")

# --- Generar dump ---
{
echo "# posta — dump $(date '+%Y-%m-%d %H:%M') (auditoría)"
echo
echo "## ÍNDICE  (ID: c.a = carpeta c, archivo a dentro de la carpeta)"
echo
i=-1; last_dir=""; file_num=0
for f in "${FILES[@]}"; do
  d="$(dirname "$f")"
  if [ "$d" != "$last_dir" ]; then
    i=$((i+1))
    last_dir="$d"
    file_num=0
    echo "### #$i ${d#./} | ${DIR_COUNT["$d"]} arch. | $(hr "${DIR_BYTES["$d"]}")"
  fi
  file_num=$((file_num + 1))
  echo "$i.$file_num|${f##*/}|$(wc -l < "$f")|$(hr "$(wc -c < "$f")")|./$f"
done
echo
echo "TOTAL archivos: $TOTAL_FILES | líneas: $TOTAL_LINES | peso incluido: $(hr "$TOTAL_BYTES") | peso proyecto (sin node_modules/target/.git): $(hr "$PESO_PROYECTO")"
echo
echo "## EXCLUIDOS (peso, sin contenido)"
echo "target/ $(hr "$PESO_TARGET") · frontend/node_modules/ $(hr "$PESO_NODEMOD") · .git/ $(hr "$PESO_GIT") · .env/.env.local (secretos; .env.example SÍ incluido) · bun.lock / Cargo.lock / package-lock.json / .gitignore · tasks.md + split-tasks.ts (tablero vivo, no código) · drizzle/meta/*.json (snapshots generados) · $OUT"
echo
echo "## MÉTRICAS"
echo "último build: $ULTIMO_BUILD | archivos dump: $TOTAL_FILES | target/: $(hr "$PESO_TARGET") | node_modules/: $(hr "$PESO_NODEMOD")"
echo
echo "## CONTENIDO"
for f in "${FILES[@]}"; do
  echo "## ./$f"
  echo '```'
  cat "$f"
  echo
  echo '```'
done
} > "$OUT"

echo "✔ dump regenerado: $OUT ($(wc -l < "$OUT") líneas, $(hr "$(stat -c %s "$OUT")") )"