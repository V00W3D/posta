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

**posta** es una aplicación de cartelera comunitaria digital. No es una red social.

La diferencia no es menor: en una red social el eje es el *vínculo entre personas* (seguidores, amigos, likes). En posta el eje es el *contenido circulante en una comunidad* — las "postas" que la gente comparte: lo que vende, lo que busca, lo que encontró, lo que quiere decir.

El nombre surge del uso coloquial argentino:
> "Amigo, viste la posta del restaurante pepito ayer? Ahora les ponen cheddar a los sanguches de milanesa."  
> — "¿Posta?!"

Ese es el efecto buscado: información viva, circulante, real — que la gente ya comparte de boca en boca — centralizada en un lugar con tecnología que la potencia.

---

## Casos de uso principales

### 1. Búsqueda agéntica por voz

Un usuario dice: *"necesito comprar una torta para un cumpleaños"*.

La IA (modelo de Candle, librería de ML en Rust) transcribe la voz a texto y actúa como agente: no solo busca pastelerías, sino también locales de cumpleaños, artículos de decoración, indumentaria, lluvias de papel, velas — todo lo que tenga sentido en ese contexto.

El diálogo es continuo:
- *"No, pero para 8 años"* → la búsqueda se redirige hacia productos y estética de esa edad.
- *"No, para 16"* → cambia el tono completamente.

El agente mantiene contexto conversacional a lo largo de la sesión.

### 2. Creación agéntica de postas

Un usuario dice: *"encontré este teléfono en X lugar, quiero encontrar a su dueño"*.

Candle inicia automáticamente un borrador de posta en la sección de objetos perdidos. El usuario puede seguir corrigiendo en voz:
- *"Pero no es Rosario de Córdoba, sino Rosario de Buenos Aires"* → la IA edita el borrador en tiempo real.
- O el usuario edita el borrador manualmente antes de publicar.

### 3. Reconocimiento de imágenes

El usuario saca una foto (hamburguesa, figura de colección, libro, etc.).  
La IA de visión identifica el objeto y busca postas relacionadas: locales de comida, tiendas de coleccionistas, librerías — todo lo pertinente al objeto fotografiado.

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
| Backend API | Rust · actix-web 4 · tokio-postgres |
| Base de datos | PostgreSQL |
| Autenticación | Token Bearer con tabla de sesiones (no JWT) |
| IA — voz a texto | Funcional: `POST /voz/transcribir` (sesión, WAV crudo, tope 10 MB y 120 s, Whisper tiny local en español; 503 sin `VOZ_MODEL`) · Candle 0.11 + hound + tokenizers |
| IA — visión | Previsto: framework Candle, modelo a definir |
| Frontend | SvelteKit 5 (web; empaquetado Tauri pendiente) |
| Acceso a datos | Funciones `db::query/query_one/query_opt/execute` (0 macros, sin builders) |

---

## Arquitectura del backend

```
backend/src/
├── main.rs              # Bootstrap: .env, logging, config::http::serve()
├── config/http.rs       # serve(): banner [TOKIO-PG], tabla de rutas reales, run()
├── config/mod.rs        # Config tipado (DB, pool, CORS, bind, modo)
├── config/pgsql.rs      # POOL OnceLock + init() con SELECT 1 + pool()
├── modules/auth/        # register, login, logout, verify (contrato+service+controlador por endpoint)
├── modules/health.rs    # GET+HEAD / (salud, objeto plano)
├── utils/routes.rs      # all_routes(): registro único (montaje+banner+OpenAPI)
├── utils/{db,error,crypto}  # query/query_one/query_opt/execute, AppError, Argon2/tokens (SQL inline)
├── utils/{auth,res,server,logfmt,config}  # extractor Bearer, respuestas, montaje, traza, config
└── sql/                 # schema.sql + seed.sql (se aplican con psql)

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
# 1. Variables de entorno (ver backend/.env.example para todas)
cp backend/.env.example backend/.env
# Editar DATABASE_URL

# 2. Schema (sin migraciones: se aplica directo con psql)
psql "$DATABASE_URL" -f backend/sql/schema.sql
psql "$DATABASE_URL" -f backend/sql/seed.sql

# 3. Compilar y correr
cd backend && cargo run
```

---

## Estado del proyecto

| Módulo | Estado |
|--------|--------|
| Auth (register `POST /register`, sin token: solo `{user_id}`) | ✅ Funcional |
| Auth (login `POST /login` devuelve `{token, user_id, username}`, logout `POST /logout`) | ✅ Funcional (sesión de 30 días, Bearer + `AuthUser`) |
| Auth (verify email/teléfono: 4× `POST /verify/...`) | ✅ Funcional (código de 6 dígitos, 15 min, canales de mentira al log: sin SMTP/SMS real) |
| Auth (recovery `POST /recovery/request`, `POST /recovery/reset`) | ✅ Funcional (token hasheado 60 min, sin oráculo, Argon2) |
| ABM de usuarios / admin (`GET /admin/users`, `PATCH /admin/users/{id}/rol`, `DELETE /admin/users/{id}`) | ✅ Funcional (exige `AdminUser`; baja lógica) |
| Postas / Cartelera (`GET /postas`, `GET /postas/{id}`, `POST /postas` con items en `posta_items`, `PATCH /postas/{id}`, `PATCH /postas/{id}/resolver`, `DELETE /postas/{id}`) | ✅ Funcional (detalle + edición incluidos; regla `fija` sin vencimiento) |
| Zonas geográficas (`GET /zona/verificar`, `GET /zonas`) | ✅ Funcional (polígono SMT + catálogo global sin polígono) |
| Categorías (`GET /categorias`) y plantillas (`GET /plantillas/{categoria}`) | ✅ Funcional (7 categorías; `lugares` con rubro, dirección, contacto y horario) |
| IA — voz a texto (`POST /voz/transcribir`, sesión, 200 + texto; 413 >10 MB, 503 sin modelo) | ✅ Funcional (Whisper tiny local, WAV crudo, 120 s) |
| IA — visión (Candle) | 🔲 Pendiente |
| Frontend (SvelteKit web) | ✅ Funcional |
| Empaquetado Tauri | 🔲 Pendiente |
| Carpeta TFI web (`/carpeta`, imprime a PDF) | ✅ Funcional |
| Privacidad de postas y vínculos | 🔲 En diseño |
