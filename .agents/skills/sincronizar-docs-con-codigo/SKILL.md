---
name: sincronizar-docs-con-codigo
description: Recalcular las cifras del proyecto Posta y alinear README, carpeta TFI y archivos web con lo que el código hace realmente. Usar después de cambiar endpoints, tablas, dependencias o tests, antes de regenerar el PDF de la carpeta, o cuando se sospeche que la documentación dice algo que el código ya no cumple.
---

# Sincronizar la documentación con el código

Posta es un TFI: la documentación no puede afirmar más (ni menos) de lo que el repo hace. Esta skill mide primero y edita después.

## 1. Medir (no copiar de memoria)

Desde la raíz del repo:

```bash
# Base de datos
grep -c "^CREATE TABLE" backend/sql/schema.sql                       # tablas
grep -c -E "^CREATE (OR REPLACE )?VIEW" backend/sql/schema.sql       # vistas
grep -c -E "^CREATE (OR REPLACE )?FUNCTION" backend/sql/schema.sql   # funciones
grep -c "^CREATE TRIGGER" backend/sql/schema.sql                     # triggers

# API: casos montados en server.rs (+1 por GET /health, que va aparte)
grep -c "\.merge(mount_" backend/src/server.rs

# Tests
(cd frontend && bun run test)     # leer el total de tests y de archivos
(cd backend && cargo test)        # leer el total

# Versiones de dependencias
grep -A40 '"dependencies"' frontend/package.json
grep -A20 '^\[dependencies\]' backend/Cargo.toml
```

Contá los endpoints leyendo también `backend/src/contracts/*.rs` (`METHOD`, `PATH`, `ACCESS`): hay dos contratos en `read_postas.rs`. Anotá la fecha de medición.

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
grep -rn -i "jwt\|candle" README.md frontend/src/lib/features/carpeta frontend/static
grep -rn "COMPLETAR" README.md frontend/src/lib/features/carpeta frontend/static
```

Cada mención debe coincidir con el estado real: Tauri y Candle son **previstos** salvo que exista el código; la autenticación es por token Bearer con tabla de sesiones, no JWT; el cliente no tiene login. Los `[COMPLETAR]` legítimos se conservan: no los reemplaces por datos inventados.

## 4. Cerrar

- `bun run verify` en `frontend/` y `cargo test` en `backend/`.
- Si tocaste la carpeta, seguí con la skill `verificar-carpeta-pdf`.
- En el mensaje final listá qué cifras cambiaron (antes y después) y qué `[COMPLETAR]` siguen pendientes.
