# posta

> **TFI — Trabajo Final Integrador**  
> Universidad Tecnológica Nacional · Facultad Regional Tucumán (UTN-FRT)  
> Tecnicatura Universitaria en Programación (TUP) · Plan 2024

---

## Estudiante

| Campo | Valor |
|-------|-------|
| Apellido y Nombre | Navarro, Victor Leandro |
| Carrera | Tecnicatura Universitaria en Programación (TUP) |
| Plan | 2024 |
| Materia | Trabajo Final Integrador (TFI) |
| Institución | UTN · Facultad Regional Tucumán (FRT) |
| Directora de carrera | Ing. María Eugenia Nuñez |
| Coordinador de proyectos | Ing. Raúl Prado |
| Contacto TFI | pps.tfi.tup@frt.utn.edu.ar |

> **Nota:** Este proyecto corresponde al **TFI (Plan 2024)**, no confundir con la PPS (Plan 2003).
> La PPS es para alumnos del plan anterior e implica práctica profesional en empresa con convenio institucional.
> El TFI no requiere cliente real ni convenio — es el desarrollo integral de un sistema propio.

---

## Qué es posta

**posta** — tu perfil en una ciudad compartida: publicás lo tuyo y te visitan. No es una red social.

La diferencia no es menor: en una red social el eje es el *vínculo entre personas* (seguidores, amigos, likes). En posta el eje es el *contenido circulante en una comunidad* — las "postas" que la gente comparte: lo que vende, lo que busca, lo que encontró, lo que quiere decir.

El nombre surge del uso coloquial argentino:
> "Amigo, viste la posta del restaurante pepito ayer? Ahora les ponen cheddar a los sanguches de milanesa."  
> — "¿Posta?!"

Ese es el efecto buscado: información viva, circulante, real — que la gente ya comparte de boca en boca — centralizada en un lugar con tecnología que la potencia.

---

## Casos de uso principales

> Estado real: la cartelera y el registro/login funcionan hoy. La
> búsqueda y la creación "agénticas", el reconocimiento de imágenes y la
> voz son el objetivo del proyecto, no una capacidad actual: no hay
> endpoints de borradores ni de voz, solo tablas `posta_borradores` y
> `posta_borrador_mensajes` reservadas.

### 1. Búsqueda por voz (objetivo; hoy sin transcripción)

Un usuario dice: *"necesito comprar una torta para un cumpleaños"*.

El objetivo es que la IA transcriba la voz y actúe como agente: no solo buscar pastelerías, sino también locales de cumpleaños, decoración, etc. Hoy no hay transcripción ni agente: el endpoint de voz se dio de baja con el backend Rust.

### 2. Creación de postas (manual hoy, borrador conversacional pendiente)

Un usuario publica una posta desde el formulario con mapa. El objetivo es iniciar el borrador por voz (*"encontré este teléfono en X lugar..."*) y corregirlo conversacionalmente; hoy la posta se crea y edita a mano y la ruta `/agente` se dio de baja.

### 3. Reconocimiento de imágenes (pendiente)

El objetivo es que el usuario saque una foto y la IA de visión identifique el objeto y busque postas relacionadas. Hoy no hay visión: sin modelo ni endpoint.

---

## Lo que posta NO es

- ❌ Red social (no hay feed de amigos, likes, seguidores)
- ❌ E-commerce (no hay carrito de compras ni pagos)
- ❌ Sistema de gestión (no hay backoffice empresarial)
- ❌ App repetitiva de restaurante/gimnasio/kiosco

**Es un centro comunitario digital.** Las postas pueden ser públicas o restringidas a un grupo (aún en diseño), y las personas no tienen "amigos" en el sentido de red social, aunque los vínculos existan para controlar visibilidad.

> El proyecto está en desarrollo activo. El modelo de privacidad de postas (pública vs. restringida) y el sistema de vínculos entre usuarios está en etapa de diseño.

---

## Stack técnico

| Capa | Tecnología |
|------|-----------|
| Backend API | TypeScript · Hono + Drizzle + Valibot (Bun) |
| Base de datos | PostgreSQL |
| Autenticación | Sesión opaca en cookie HttpOnly `posta_sid` con tabla única `tokens` (no JWT, no Bearer) |
| IA — voz a texto | Baja: sin endpoint de voz (tablas de borradores reservadas, sin agente) |
| IA — visión | Previsto: framework a definir, modelo a definir |
| Frontend | SvelteKit 2, Svelte 5 (runes), Tailwind 4 (web; sin empaquetado Tauri) |
| Acceso a datos | Drizzle sobre `postgres` (sin builders fuera del ORM) |

---

## Arquitectura del backend

```
backend/src/
├── index.ts             # Arranque: lee env, sirve la app (127.0.0.1:8081)
├── config/              # env Valibot + app Hono + pool postgres
├── modules/health/      # GET / (liveness) + GET /lista (readiness) + /openapi.json
├── modules/auth/        # register, login, logout, refresh, verify, recovery
├── modules/postas/      # cartelera, chat, encuentro, catálogos y zonas
├── modules/admin/       # ABM de usuarios con rol
└── schema.ts            # Drizzle espejo de las migraciones (sin DDL)

frontend/src/
├── lib/core/            # http (ApiError) + async (Resource/Action)
├── lib/domain/          # Tipos, límites y reglas (posta.ts)
├── lib/features/postas/ # UI de cartelera + api delgada
├── lib/features/mapa/   # Leaflet (carga diferida)
├── lib/features/carpeta/  # Carpeta TFI web (ruta /carpeta, imprime a PDF)
├── lib/design-system/   # Primitivas + Field + ConfirmHost
├── lib/stores/          # theme, toast, session, categorias
└── routes/carpeta/      # Página de la carpeta
```

---

## Contexto académico

El TFI (Plan 2024) requiere, según la Ordenanza Nº 2018 del Consejo Superior de la UTN:

- **95 horas reloj** de desarrollo del sistema
- **Sistema real y ejecutable** — no diseño, no simulación, no maqueta
- **Funcionalidad completa mínima**: CRUD sobre al menos dos entidades principales
- **Gestión de usuarios**: ABM, login, roles (Admin / Usuario como mínimo)
- **Persistencia de datos real** (PostgreSQL)
- **Código propio, ordenado, con buenas prácticas**
- **Seguimiento académico**: mínimo 3 instancias de seguimiento con docente tutor
- **Defensa oral** del sistema desarrollado

### Documentación institucional

Los documentos de referencia del TFI están en [`docs/tfi/`](docs/tfi/):

| Archivo | Contenido |
|---------|-----------|
| `CRITERIOS PARA EL PROYECTO FINAL.pdf` | Requisitos técnicos, tipos de proyectos aceptados, diferencias PPS/TFI |
| `SOBRE EL TFI PLAN 2024.pdf` | Reglamento oficial del TFI según Plan 2024 |
| `PLAN 2024.pdf` | Plan de estudios completo de la TUP |
| `1 - Guía para la Carpeta de Presentación del Proyecto PPS-TFI.pdf` | Guía para armar la carpeta de presentación |
| `2 - FORMULARIO INSCRIPCION PPS - TFI.pdf` | Formulario de inscripción |
| `3 - Planilla Evaluación Proyecto Final PPS - TFI.pdf` | Rúbrica de evaluación |
| `referencia-carpeta-TFI-FLUXX.pdf` | Modelo de carpeta TFI de proyecto anterior (referencia) |
| `Normalización de Tablas.pdf` | Herramienta conceptual — normalización de DB |

---

## Levantar el backend

```bash
# 1. Variables de entorno por partes (ver backend/.env.example para todas)
cp backend/.env.example backend/.env
# Editar PG_USER, PG_PASS, PG_DB

# 2. Migraciones Drizzle (tablas en backend/drizzle/)
cd backend && bun install && bun run db:migrate

# 3. Correr (Bun)
cd backend && bun run dev   # 127.0.0.1:8081
```

## Smoke E2E (world/feed contra API real)

```bash
# 1. Backend con DB de test migrada (el backend solo lee PG_*;
#    TEST_PG_* es solo del preload de `bun test` en backend)
cd backend && PG_DB=posta_test bun run db:migrate
# Semilla mínima (roles, categorías, plantillas, device_types, zones):
# copiarla una vez desde la DB de desarrollo
pg_dump -h 127.0.0.1 -U posta -d posta --data-only \
  --table=roles --table=categorias --table=plantillas \
  --table=device_types --table=sexes --table=zones \
  | psql -h 127.0.0.1 -U posta -d posta_test
cd backend && PG_DB=posta_test PORT=8081 bun run dev &
# 2. Frontend
cd frontend && VITE_API_URL=http://127.0.0.1:8081 bun run dev &
# 3. Smoke (7 aserciones: redirect raíz→feed, world legacy, feed+API, redirect legacy /tablero→feed,
#    salud de la API, register/login/publicar/logout por UI)
cd frontend && bun run e2e:smoke
# Con otras URLs: BASE_URL=http://127.0.0.1:1420 API_URL=http://127.0.0.1:8081 bun run e2e:smoke
```

---

## Estado del proyecto

| Módulo | Estado |
|--------|--------|
| Auth (register `POST /register`, sin token: solo `{user_id}`) | ✅ Funcional |
| Auth (login `POST /login`, `GET /auth/me`, logout `POST /logout`) | ✅ Funcional (cookie HttpOnly `posta_sid`, tabla única `tokens`) |
| Auth (verify email/teléfono: 4× `POST /verify/...`) | ✅ Funcional (código de 6 dígitos, 15 min, canales de mentira al log: sin SMTP/SMS real) |
| Auth (recovery `POST /recovery/request`, `POST /recovery/reset`) | ✅ Funcional (token hasheado 60 min, sin oráculo, Argon2) |
| ABM de usuarios / admin (`GET /admin/users`, `PATCH /admin/users/{id}/rol`, `DELETE /admin/users/{id}`) | ✅ Funcional (exige `AdminUser`; baja lógica) |
| Postas / Cartelera (`GET /postas`, `GET /postas/{id}`, `POST /postas` con items en `posta_items`, `PATCH /postas/{id}`, `PATCH /postas/{id}/resolver`, `DELETE /postas/{id}`) | ✅ Funcional (detalle + edición incluidos; regla `fija` sin vencimiento) |
| Zonas geográficas (`GET /zona/verificar`, `GET /zonas`) | ✅ Funcional (polígono SMT + catálogo global sin polígono) |
| Categorías (`GET /categorias`) y plantillas (`GET /plantillas/{categoria}`) | ✅ Funcional (7 categorías; `lugares` con rubro, dirección, contacto y horario) |
| IA — voz a texto | ❌ Baja (sin endpoint; tablas de borradores reservadas, sin agente) |
| IA — visión | 🔲 Pendiente |
| Frontend (SvelteKit web) | ✅ Funcional |
| Empaquetado Tauri | 🔲 Pendiente |
| Carpeta TFI web (`/carpeta`, imprime a PDF) | ✅ Funcional |
| Privacidad de postas y vínculos | 🔲 En diseño |
