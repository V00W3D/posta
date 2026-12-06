# Posta

> **TFI — Trabajo Final Integrador**
> Universidad Tecnológica Nacional · Facultad Regional Tucumán (UTN-FRT)
> Tecnicatura Universitaria en Programación (TUP) · Plan 2024

| Campo | Valor |
| --- | --- |
| Autor | Navarro, Victor Leandro |
| Legajo | 61550 |
| Carrera | Tecnicatura Universitaria en Programación (TUP) |
| Materia | Trabajo Final Integrador (TFI) — Plan 2024 |
| Contacto TFI | pps.tfi.tup@frt.utn.edu.ar |

> Este proyecto corresponde al **TFI (Plan 2024)**, no a la PPS (Plan 2003). El TFI
> no exige cliente real ni convenio institucional: es el desarrollo integral de un
> sistema propio, con 95 horas reloj declaradas.

---

## Qué es Posta

Una red social de comunidad. Cada publicación (**posta**) se arma como documento de
bloques, pertenece a uno de cuatro canales fijos (**global, mercado, eventos y
sistema**), declara su audiencia y tiene un ciclo de vida con resolución. Las
personas se relacionan por seguimiento, cercanía y vínculos bilaterales, conversan
en comentarios, grupos y mensajes directos, y cuentan con moderación auditada.

Lo que la distingue de una red convencional: una **IA local** que etiqueta
automáticamente cada publicación y monitorea los chats de compra y venta, con
reglas explícitas y **sin ranking ni telemetría de terceros**.

## Glosario (el vocabulario del código)

| Término | Qué es |
| --- | --- |
| **posta** | La publicación. Es la entidad central del sistema |
| **canal** | El tipo de posta: `global`, `mercado`, `eventos`, `sistema` |
| **adhesión** | Reacción con verbo de canal (no existe "me gusta" genérico) |
| **vínculo** | Relación bilateral: amistad, mejor amistad, pareja |
| **resolución** | Cierre del ciclo de vida de una posta (vendida, resuelta, expirada) |
| **etiqueta** | Clasificación automática de la IA sobre una publicación o un chat de compra y venta |
| **veredicto** | Decisión de moderación sobre un reporte |

El código, la base y la API usan **el mismo vocabulario, en español** (`postas`,
`canal`, `visibilidad`, `tipo_cuenta`). Los nombres en inglés quedan solo en las
librerías de terceros.

## Stack

| Capa | Tecnología |
| --- | --- |
| Backend | TypeScript sobre Bun · Hono · Drizzle · Valibot |
| Base de datos | PostgreSQL (36 tablas, migraciones versionadas en `backend/drizzle/`) |
| Frontend | SvelteKit 2 · Svelte 5 (runes) · Tailwind 4 · `adapter-static` |
| Autenticación | Sesión opaca en cookie HttpOnly `posta_sid` con rotación de token |
| Medios | `sharp` (reencode de imágenes, sin metadatos) |
| Documento del TFI | Paged.js + headless shell de Chromium |

## Cómo se lee el proyecto

La regla es una sola: **cada capa habla hacia abajo, nunca hacia arriba**. Si
alguien necesita entender un flujo, lo lee en este orden: contrato → servicio →
endpoint (backend), y `domain` → `features` → componente (frontend).

```
backend/src/
├── index.ts            arranque: lee el entorno y sirve la app (127.0.0.1:8081)
├── contracts/          esquemas Valibot y límites — la fuente única de verdad
├── schema/             tablas Drizzle (espejo de las migraciones, sin DDL)
├── api/
│   ├── index.ts        registro de todos los endpoints
│   ├── mount.ts        defineEndpoint: guardas + contrato + OpenAPI
│   ├── middleware/     sesión, origen, límites
│   └── modules/        un dominio por carpeta:
│       ├── auth/       cuentas, sesiones, 2FA, recupero, exportación
│       ├── posts/      postas, reacciones, comentarios, juicios, PDF
│       ├── social/     vínculos, bloqueos, mensajes directos, avisos
│       ├── groups/     grupos, miembros, roles
│       ├── world/      perfiles, atributos, exploración
│       ├── admin/      usuarios, moderación, auditoría
│       ├── media/      subida y reencode
│       └── health/     salud y disponibilidad
└── scripts/            migraciones, semilla, respaldo

frontend/src/
├── routes/             una carpeta por pantalla (URL = carpeta, en español)
├── lib/nucleo/         http (ApiError), async (Resource/Action), rutas
├── lib/dominio/        tipos y reglas puras del negocio
├── lib/features/       UI por dominio: postas, mensajes, red, mundo, cuenta…
├── lib/diseno/         primitivas de interfaz (Button, Field, Menu, Icon…)
├── lib/contracts/      ESPEJO generado de backend/src/contracts — no editar
└── app.css             tokens del sistema visual (color, tipografía, espacio)

scripts/                herramientas del repositorio (no de la app)
├── barrido.sh          capturas de navegación autenticada
└── ci-paralelo.sh      grupos de verificación en paralelo
```

**Contratos sin duplicación:** `backend/src/contracts` es la fuente; el frontend
recibe una copia generada por `bun scripts/gen.ts contracts`. Un cambio de esquema
se hace una vez y se propaga con ese comando.

**Frontera de nombres (la única que queda en inglés).** En el esquema Drizzle cada
línea escribe las dos caras juntas —`accountType: text('tipo_cuenta')`—: la
propiedad de TypeScript sigue la convención de JavaScript y la columna SQL está en
español, que es lo que se ve en la base, en la API y en el documento. El mapeo es
visible en la misma línea, y renombrar esas propiedades tocaría ~2.000 usos con
nombres genéricos (`body`, `status`, `name`) que también existen fuera de la base:
se decidió dejarlo explícito antes que arriesgar el sistema por cosmética.

## Cómo se levanta

```bash
bun install

# 1. Entorno del backend (PG_USER, PG_PASS, PG_DB, PORT…)
cp backend/.env.example backend/.env

# 2. Base de datos
cd backend && bun run db:migrate

# 3. Datos de demostración (opt-in: usuarios y postas de ejemplo)
SEED_DEMO_USERS=1 bun run db:seed

# 4. Aplicación
bun run dev            # backend 127.0.0.1:8081 + frontend 127.0.0.1:1420
```

## Cómo se verifica

| Comando | Qué prueba |
| --- | --- |
| `bun run typecheck` | Tipos en backend y frontend (0 errores es el piso) |
| `bun run lint` | Reglas de import y ciclos |
| `bun run build` | Que el sitio compile completo |
| `cd backend && bun test` | 150 archivos de prueba: sesiones, idempotencia, precios, cola, visibilidad |
| `bun run quality:duplication` | Duplicación con jscpd (los espejos generados están excluidos) |
| `bun run quality:unused` | Código y dependencias sin uso (knip) |
| `bun scripts/gen.ts contracts --check` | Que el espejo de contratos del frontend no se haya desviado |
| `bun run humo` | Flujo completo contra la API viva (27 comprobaciones): publicar, comentar, reaccionar, seguir, grupo y moderar, más los bordes que deben rechazarse |
| `cd frontend && bun run capturas` | Regenera las 43 capturas del manual a 1440 px |
| `cd frontend && bun run carpeta:pdf` | Genera la carpeta del TFI y el manual de usuario |
| `cd frontend && bun run carpeta:verificar` | Controla tamaño Carta, secciones, paginación y tablas |

Los dos PDF quedan en `privado/` (ignorado por git) e incluyen las capturas
generadas por `capturas.ts`, de modo que documento y aplicación no se desincronizan.

## Estado

| Área | Estado |
| --- | --- |
| Identidad: alta, ingreso, 2FA, recupero, sesiones, exportación y baja | Funcional |
| Publicación: cuatro canales, bloques, audiencia, resolución, búsqueda | Funcional |
| Red: seguimiento, cercanos, vínculos, bloqueos y silencios | Funcional |
| Conversación: comentarios, mensajes directos, grupos con roles y encuentros | Funcional |
| Moderación: reportes, veredictos, sanciones y auditoría inmutable | Funcional |
| IA local: etiquetas automáticas y vigilancia de chats de compra y venta | Funcional |
| Reportes: panel de administración y exportación CSV/JSON/ZIP + tarjeta PDF | Funcional |
| API | 140 operaciones sobre 101 rutas, documentadas en `/openapi.json` |
| Paquete instalable y federación | Fuera del alcance declarado |

## Contexto académico

Requisitos del TFI (Plan 2024) y cómo los cumple el proyecto:

- **95 horas reloj** — 101,0 h declaradas, con registro de jornadas y tres
  estimaciones independientes (Planning Poker, PERT, Function Points).
- **Sistema real y ejecutable** — aplicación operativa con datos de demostración.
- **CRUD sobre dos entidades** — postas y usuarios (más grupos y encuentros).
- **Gestión de usuarios** — ABM, ingreso, roles administrador/usuario y recupero.
- **Persistencia real** — PostgreSQL normalizado hasta tercera forma.
- **Reportes** — visualización en pantalla y exportación a CSV/JSON/ZIP y PDF.
- **Carpeta por correo + Mesa de Entrada + defensa oral** — documento de 68 páginas
  más el manual de usuario (las páginas exactas, `pdfinfo` sobre `privado/`).

La documentación institucional y el detalle de la carpeta viven en
[`docs/tfi/`](docs/tfi/_extracto.md); el estado de la cola de trabajo, en
[`docs/perfeccion/QUEUE.md`](docs/perfeccion/QUEUE.md).
