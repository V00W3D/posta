---
name: sincronizar-docs-con-codigo
description: Recalcular las cifras del proyecto Posta y alinear README, carpeta TFI y archivos web con lo que el código hace realmente. Usar después de cambiar endpoints, tablas, dependencias o tests, antes de regenerar el PDF de la carpeta, o cuando se sospeche que la documentación dice algo que el código ya no cumple.
---

# Sincronizar la documentación con el código

Posta es un TFI: la documentación no puede afirmar más (ni menos) de lo que el repo hace. Esta skill mide primero y edita después.

## 1. Medir (no copiar de memoria)

Desde la raíz del repo:

```bash
# Base de datos (tablas Drizzle en el schema)
grep -c "pgTable(" backend/src/schema.ts                            # tablas

# API: rutas Hono montadas (contar método+path en cada routes.ts)
grep -rhoE '\.(get|post|patch|delete|head)\("[^"]*"' backend/src/modules/*/routes.ts | sort -u

# Tests
(cd frontend && bun run test)     # leer el total de tests y de archivos
(cd backend && bun test)          # leer el total (con TEST_PG_* para los de DB)

# Versiones de dependencias
grep -A30 '"dependencies"' backend/package.json
grep -A30 '"dependencies"' frontend/package.json
```

Contá los endpoints leyendo `backend/src/modules/*/routes.ts` (método + path). Anotá la fecha de medición.

## 2. Actualizar (en este orden)

1. `frontend/src/lib/features/carpeta/contenido/metricas.ts`: cifras y fecha de medición. Es la única fuente de cifras de la carpeta.
2. `frontend/src/lib/features/carpeta/contenido/tecnologias.ts`: versiones y estado (`en-uso` o `prevista`).
3. `README.md`: tabla «Estado del proyecto», stack y estructura de directorios (las rutas reales del frontend son `src/lib/...`).
4. Carpeta: Anexo de API (método, ruta, acceso, códigos), modelo de datos y DER si cambió el esquema, matriz de cumplimiento, resultados.
5. Archivos web: lista de endpoints y estado en `frontend/static/llms.txt`; fecha y componentes en `frontend/static/humans.txt`; `lastmod` en `sitemap.xml` si cambió una página; fecha `Expires` de `security.txt` (debe seguir en el futuro y a menos de un año).
6. `AGENTS.md` (raíz y anidados) si cambió la lista «No existe» o algún comando.

## 3. Buscar contradicciones

```bash
grep -rn -i "instalable\|tauri" README.md frontend/src/lib/features/carpeta frontend/static
grep -rn -i "actix\|tokio\|cargo \|candle" README.md frontend/src/lib/features/carpeta frontend/static
grep -rn "COMPLETAR" README.md frontend/src/lib/features/carpeta frontend/static
```

Cada mención debe coincidir con el estado real: Tauri es **previsto** salvo que exista el código; la autenticación es access breve + refresh rotativo en cookie HttpOnly; el backend es TypeScript (Bun + Hono + Drizzle + Valibot), sin Rust. Los `[COMPLETAR]` legítimos se conservan: no los reemplaces por datos inventados.

## 4. Cerrar

- `bun run verify` en `frontend/` y `bun test` en `backend/`.
- Si tocaste la carpeta, seguí con la skill `verificar-carpeta-pdf`.
- En el mensaje final listá qué cifras cambiaron (antes y después) y qué `[COMPLETAR]` siguen pendientes.
