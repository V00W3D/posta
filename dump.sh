#!/usr/bin/env bash
#
# dump.sh — genera un único markdown con el CÓDIGO FUENTE del proyecto Posta,
# optimizado para auditoría con IAs. Shell puro, sin Python.
#
# Uso:  ./dump.sh              → genera ./dump.md (solo fuente)
#       ./dump.sh otro.md      → genera ./otro.md (solo fuente)
#       ./dump.sh --todo       → genera ./dump.md (todo lo trackeado)
#       ./dump.sh otro.md --todo → genera ./otro.md (todo lo trackeado)
#
# FUENTE DE LISTADO: git ls-files — instantáneo y exacto (solo código
# trackeado; nada de target/, node_modules/, .svelte-kit/, build/ ni .env,
# que nunca se trackean). El dump mismo queda excluido por nombre.

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

MODO="fuente"
OUT="dump.md"
for arg in "$@"; do
  if [ "$arg" = "--todo" ]; then
    MODO="todo"
  else
    OUT="$arg"
  fi
done

# Extensiones consideradas código fuente (el resto es docs/config).
FUENTE_RE='\.(ts|tsx|js|mjs|cjs|svelte|sql|css|html|rs|py)$'

# Archivos de más de este tamaño se listan pero no se vuelcan (ruido).
MAX_BYTES=262144

# bytes → texto compacto
hr() {
  local b=$1
  if   [ "$b" -ge 1048576 ]; then printf '%d.%dM' "$((b/1048576))" "$(((b%1048576)*10/1048576))"
  elif [ "$b" -ge 1024 ];    then printf '%d.%dK' "$((b/1024))"    "$(((b%1024)*10/1024))"
  else printf '%dB' "$b"; fi
}

# --- Archivos incluidos (trackeados por git, sin binarios ni secretos) ---
# .env.example SÍ entra en modo --todo (plantilla sin secretos);
# .env y *.local, nunca.
mapfile -t RAW_FILES < <(
  git ls-files -z | tr '\0' '\n' \
    | grep -v -E '(^|/)\.env$' \
    | grep -v -E '\.env\.local$' \
    | grep -v -E '(^|/)\.gitignore$' \
    | grep -v -E '(^|/)(bun\.lock|bun\.lockb|Cargo\.lock|package-lock\.json)$' \
    | grep -v -E '(^|/)tasks\.md$' \
    | grep -v -E '(^|/)split-tasks\.ts$' \
    | grep -v -E '(^|/)drizzle/meta/.*\.json$' \
    | grep -v -E '^\.superpowers/' \
    | grep -v -E "^$OUT\$" \
    | grep -v -E '\.(png|jpe?g|gif|webp|bmp|avif|svg|ico|icns|pdf|woff2?|ttf|otf|eot|mp3|mp4|webm|ogg|wav|zip|gz|tar|db|sqlite)$' \
    | LC_ALL=C sort
)

# En modo fuente: solo extensiones de código (fuera docs, configs, scripts).
if [ "$MODO" = "fuente" ]; then
  mapfile -t RAW_FILES < <(printf '%s\n' "${RAW_FILES[@]}" | grep -E "$FUENTE_RE" || true)
fi

FILES=()
GRANDES=()
for f in "${RAW_FILES[@]}"; do
  [ -f "$f" ] || continue
  if [ "$(wc -c < "$f")" -gt "$MAX_BYTES" ]; then
    GRANDES+=("$f")
  else
    FILES+=("$f")
  fi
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

# --- Generar dump ---
{
echo "# posta — dump $(date '+%Y-%m-%d %H:%M') (auditoría, modo: $MODO)"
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
echo "TOTAL archivos: $TOTAL_FILES | líneas: $TOTAL_LINES | peso incluido: $(hr "$TOTAL_BYTES")"
echo
if [ "$MODO" = "fuente" ]; then
  echo "## ALCANCE (modo fuente)"
  echo "Solo extensiones ts/tsx/js/mjs/cjs/svelte/sql/css/html/rs/py. Docs (\*.md), configs (json/toml/yaml), scripts .sh y lockfiles quedan fuera. Pasá --todo para el dump completo."
  echo
fi
if [ "${#GRANDES[@]}" -gt 0 ]; then
  echo "## OMITIDOS POR TAMAÑO (>$((MAX_BYTES/1024))KB, solo listados)"
  printf -- '- ./%s\n' "${GRANDES[@]}"
  echo
fi
echo "## EXCLUIDOS (sin contenido)"
echo "target/ · frontend/node_modules/ · .git/ · .env/.env.local (secretos) · binarios multimedia · $OUT"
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

echo "✔ dump regenerado [$MODO]: $OUT ($(wc -l < "$OUT") líneas, $(hr "$(stat -c %s "$OUT")") )"
