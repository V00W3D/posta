# posta

> **TFI — Trabajo Final Integrador**  
> Universidad Tecnológica Nacional · Facultad Regional Tucumán (UTN-FRT)  
> Tecnicatura Universitaria en Programación (TUP) · Plan 2024

---

## Estudiante

| Campo | Valor |
|-------|-------|
| Apellido y Nombre | Navarro, Victor Leandro |
| Legajo | 61550 |
| DNI | 47.356.699 |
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
| Backend API | Rust · Axum · SQLx |
| Base de datos | PostgreSQL |
| Autenticación | Token Bearer con tabla de sesiones (no JWT) |
| IA — voz a texto | [Candle](https://github.com/huggingface/candle) (Rust ML) |
| IA — visión | Candle (reconocimiento de imágenes) |
| Frontend | Tauri (app desktop/mobile) |
| Macros SQL | Propias: `q!`, `x!`, `q_as!`, `scalar!`, `tx!`, `opt!`… |

---

## Arquitectura del backend

```
backend/src/
├── main.rs              # Orquestador: init + config::http::serve()
│
├── config/
│   ├── pgsql.rs         # Pool de conexiones PostgreSQL (POOL global)
│   └── http.rs          # Axum: CORS, router r!(), listener, serve()
│
├── utils/
│   ├── db.rs            # Macros SQL: q!, x!, q1!, q_as!, scalar!, tx!, opt!, …
│   ├── env.rs           # required() / optional() para variables de entorno
│   ├── error.rs         # AppError — tipo único de error de la app
│   ├── routes.rs        # Macro r!() para declarar rutas de forma compacta
│   ├── types.rs         # Response<T>, Data<T> — tipos globales de respuesta
│   └── validate.rs      # validate() — wrapper del crate validator
│
├── auth/
│   ├── mod.rs           # routes() → Router con /register, /login, /logout
│   ├── middleware.rs    # AuthUser extractor (token Bearer → sesión válida)
│   ├── helpers.rs       # hash_password, generate_token, create_session, …
│   ├── register.rs
│   ├── login.rs
│   └── logout.rs
│
├── report.rs            # CRUD de postas/carteles (entidad principal)
├── category.rs          # Catálogo de categorías
├── post.rs              # Postas cortas
└── geo.rs               # Verificación geográfica (zonas, point-in-polygon)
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
# 1. Variables de entorno
cp backend/.env.example backend/.env
# Editar DATABASE_URL y BIND_ADDR

# 2. Migraciones
cd backend && sqlx migrate run

# 3. Compilar y correr
cargo run
```

---

## Estado del proyecto

| Módulo | Estado |
|--------|--------|
| Auth (register / login / logout) | ✅ Funcional |
| Middleware de sesión (AuthUser) | ✅ Funcional |
| Categorías | ✅ Funcional |
| Postas / Cartelera (report) | 🔧 En progreso |
| Zonas geográficas | ✅ Funcional |
| IA — voz a texto (Candle) | 🔲 Pendiente |
| IA — visión (Candle) | 🔲 Pendiente |
| Frontend (Tauri) | 🔲 Pendiente |
| Privacidad de postas y vínculos | 🔲 En diseño |
