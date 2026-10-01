# AGENTS.md — frontend

SvelteKit 2 con Svelte 5, Tailwind 4 y Vite, compilado como **SPA estática** (`adapter-static`, `fallback: 'index.html'`). Reglas generales en el `AGENTS.md` de la raíz; acá solo lo propio del frontend.

## Modo de trabajo

- **Runes obligatorias** en todo el proyecto (`$state`, `$derived`, `$props()`), excepto en `node_modules`. No uses la sintaxis legacy.
- **No hay servidor de SvelteKit**: nada de `+page.server.ts`, `load` de servidor ni endpoints en `routes/`. Todo dato viene de la API por HTTP. Rutas actuales: `/` (landing), `/tablero` (tablón full-screen), `/postas/[id]` (detalle), `/login`, `/register`, `/verify`, `/account-recovery` (pide el enlace) y `/account-recovery/reset?token=` (elige la clave nueva), conectadas a `POST /account-recovery`, `POST /recovery/reset`, `/admin` y `/carpeta` (carpeta TFI).
- **Toda llamada a la API pasa por `$lib/core/http`** (no hagas `fetch` directo). Los estados de carga, error y vacío usan `createResource` de `$lib/core/async.svelte`.
- **Autenticación:** sesión única en cookie HttpOnly `posta_sid` (tabla única `tokens`, sin Bearer ni `/auth/refresh`); `session` guarda identidad solo en memoria (nunca el token, nada en storage), al arrancar llama a `GET /auth/me`, y ante un 401 en algo protegido limpia y navega a `/login?redirect=` una sola vez. Login y logout se anuncian entre pestañas por `BroadcastChannel('posta-auth')`. Sin bypass por header (`X-Dev-User` no existe: el backend lo ignora). El masthead muestra Entrar/Registrarse sin sesión y Salir con sesión.
- API base: `VITE_API_URL` (por defecto `http://127.0.0.1:8081`, el backend).

## Estructura (`src/lib/`)

```
core/            http (ApiError, cliente único) y async (Resource/Action)
domain/          tipos, límites y reglas (posta.ts); deben coincidir con las validaciones del backend
features/        postas/ (cartelera), auth/ (login, registro), mapa/ (Leaflet, carga diferida), carpeta/ (carpeta TFI)
design-system/   primitivas (Button, Modal, Field...) y ConfirmHost
stores/          theme, toast, session, categorias
utils/           format, validation
```

## Diseño y estilo

- Tokens de color, tipografía y espaciado en `src/app.css`; tema claro. Usá los tokens y las primitivas de `design-system/`; no pongas colores sueltos.
- Íconos de interfaz: `@lucide/svelte`. **Lucide no tiene logos de marcas**: para tecnologías usá `simple-icons`.
- Textos de la interfaz en español rioplatense (voseo: «Reintentá»).
- Prettier: tabs, comillas simples, sin comas finales, ancho 100 (`tailwindStylesheet: './src/app.css'`).

## Pruebas

Vitest en entorno **node**, solo `src/**/*.test.ts`. Los `*.svelte.test.*` están excluidos, así que la lógica que quieras testear va en módulos `.ts` puros. Los tests viven en `src/tests/` (core, domain, utils, features/carpeta). Comando: `bun run test`; el chequeo completo es `bun run verify`.

## Carpeta TFI (`features/carpeta`, ruta `/carpeta`)

- El contenido son **datos tipados** en `features/carpeta/contenido/*.ts`. Los componentes no contienen texto de la tesis.
- Las hojas son A4 reales paginadas con Paged.js; la paleta `--doc-*` es independiente del tema de la app (la hoja siempre es blanca).
- `bun run carpeta:pdf` genera `static/carpeta-tfi-posta.pdf`; `bun run carpeta:verificar` lo audita. Requieren Chromium de Playwright y poppler (`pdfinfo`, `pdftotext`, `pdftoppm`).
- Para redactar usá la skill `redactar-carpeta-tfi`; para revisar el PDF, `verificar-carpeta-pdf`.

## `static/`

`robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt`, `.well-known/security.txt` y el PDF de la carpeta se copian tal cual al build (verificado con adapter-static). `robots.txt`, `sitemap.xml`, `llms.txt` y `security.txt` llevan `[COMPLETAR-DOMINIO]` hasta que haya dominio; `security.txt` además necesita un correo de contacto propio del autor (no el buzón de la facultad).
