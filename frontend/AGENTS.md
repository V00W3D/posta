# AGENTS.md — frontend

SvelteKit 2 con Svelte 5, Tailwind 4 y Vite, compilado como **SPA estática** (`adapter-static`, `fallback: 'index.html'`). Reglas generales en el `AGENTS.md` de la raíz; acá solo lo propio del frontend.

## Modo de trabajo

- **Runes obligatorias** en todo el proyecto (`$state`, `$derived`, `$props()`), excepto en `node_modules`. No uses la sintaxis legacy.
- **No hay servidor de SvelteKit**: nada de `+page.server.ts`, `load` de servidor ni endpoints en `routes/`. Todo dato viene de la API por HTTP. Rutas actuales: `/` (cartelera), `/login`, `/register`, `/account-recovery` (placeholder honesto, sin endpoint de recupero) y `/carpeta` (carpeta TFI).
- **Toda llamada a la API pasa por `$lib/core/http`** (no hagas `fetch` directo). Los estados de carga, error y vacío usan `createResource` de `$lib/core/async.svelte`.
- **Autenticación:** `session` persiste token Bearer + user id (localStorage con «recuérdame», sessionStorage sin él), restaura con `session.init()` a top-level del layout y manda `Authorization: Bearer`; `X-Dev-User` solo existe con `vite dev` como fallback. El masthead muestra Entrar/Registrarse sin sesión y Salir con sesión.
- API base: `VITE_API_URL` (por defecto `http://127.0.0.1:8080`).

## Estructura (`src/lib/`)

```
core/            http (ApiError, cliente único) y async (Resource/Action)
domain/          tipos, límites y reglas (posta.ts); deben coincidir con las validaciones del backend
features/        postas/ (cartelera), auth/ (login, registro), mapa/ (Leaflet, carga diferida), carpeta/ (carpeta TFI)
design-system/   primitivas (Button, Modal, Field...) y ConfirmHost
stores/          theme, toast, session, categorias
utils/           format, validation
```

El `README.md` todavía muestra `frontend/src/core/...`: la ruta real es `frontend/src/lib/core/...`. Corregilo si tocás esa sección.

## Diseño y estilo

- Tokens de color, tipografía y espaciado en `src/app.css`; tema claro/oscuro con `data-theme` en `<html>`. Usá los tokens y las primitivas de `design-system/`; no pongas colores sueltos.
- Íconos de interfaz: `@lucide/svelte`. **Lucide no tiene logos de marcas**: para tecnologías usá `simple-icons`.
- Textos de la interfaz en español rioplatense (voseo: «Reintentá»).
- Prettier: tabs, comillas simples, sin comas finales, ancho 100. ⚠ `prettier.config.js` apunta a `./src/routes/layout.css`, que no existe en el repo (el CSS global es `src/app.css`): revisalo antes de formatear con el plugin de Tailwind.

## Pruebas

Vitest en entorno **node**, solo `src/**/*.test.ts`. Los `*.svelte.test.*` están excluidos, así que la lógica que quieras testear va en módulos `.ts` puros. Los tests viven en `src/tests/` (core, domain, utils, features/carpeta). Comando: `bun run test`; el chequeo completo es `bun run verify`.

## Carpeta TFI (`features/carpeta`, ruta `/carpeta`)

- El contenido son **datos tipados** en `features/carpeta/contenido/*.ts`. Los componentes no contienen texto de la tesis.
- Las hojas son A4 reales paginadas con Paged.js; la paleta `--doc-*` es independiente del tema de la app (la hoja siempre es blanca).
- `bun run carpeta:pdf` genera `static/carpeta-tfi-posta.pdf`; `bun run carpeta:verificar` lo audita. Requieren Chromium de Playwright y poppler (`pdfinfo`, `pdftotext`, `pdftoppm`).
- Para redactar usá la skill `redactar-carpeta-tfi`; para revisar el PDF, `verificar-carpeta-pdf`.

## `static/`

`robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt`, `.well-known/security.txt` y el PDF de la carpeta se copian tal cual al build (verificado con adapter-static). `robots.txt`, `sitemap.xml`, `llms.txt` y `security.txt` llevan `[COMPLETAR-DOMINIO]` hasta que haya dominio; `security.txt` además necesita un correo de contacto propio del autor (no el buzón de la facultad).
