-- Posta — esquema inicial del MVP
-- Orden: users → sessions → password_reset_tokens → carteles
-- Extensiones
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================= USERS =============================
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT NOT NULL UNIQUE,
    -- hash argon2id de la contraseña (formato PHC string)
    password_hash TEXT NOT NULL,
    -- apodo público opcional; se completa en registro futuro
    display_name  TEXT,
    -- barrio verificado del usuario (texto + zona derivada por geo)
    city          TEXT,
    -- zona verificada (nombre de barrio/localidad); se llena con point-in-polygon
    zone          TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================ SESSIONS ===========================
CREATE TABLE IF NOT EXISTS sessions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- token opaco de sesión (random 32 bytes hex) — nunca exponer el id
    token      TEXT NOT NULL UNIQUE,
    -- remember-me: vidas largas (30d) vs cortas (24h); expira en columna
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);

-- ===================== PASSWORD_RESET_TOKENS =====================
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pwreset_user ON password_reset_tokens(user_id);

-- ============================ CARTELES ===========================
-- Primitiva única del dominio: cualquier publicación del barrio.
-- Categorías son un set FIJO (check constraint en la fila).
-- regla_resolucion: consenso / claim / expira
CREATE TABLE IF NOT EXISTS carteles (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    categoria        TEXT NOT NULL CHECK (categoria IN (
        'Venta/Oferta','Objetos perdidos','Alerta/Reporte',
        'Ayuda mutua','Propuesta','Servicio'
    )),
    titulo           TEXT NOT NULL CHECK (char_length(titulo) BETWEEN 3 AND 120),
    cuerpo           TEXT NOT NULL DEFAULT '' CHECK (char_length(cuerpo) <= 2000),
    -- tag libre con autocompletado; la tabla de alias se agrega en Fase 2
    tag              TEXT,
    -- foto opcional: ruta o clave de objeto; sin URL externa en MVP
    foto             TEXT,
    -- ubicación opcional (lat/lng) — el mapa NO usa tiles: solo Google Maps
    lat              DOUBLE PRECISION CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90)),
    lng              DOUBLE PRECISION CHECK (lng IS NULL OR (lng BETWEEN -180 AND 180)),
    -- zona verificada por point-in-polygon al crear/editar
    zone             TEXT,
    regla_resolucion TEXT NOT NULL DEFAULT 'expira' CHECK (regla_resolucion IN ('consenso','claim','expira')),
    -- estado de resolución
    resolved         BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at       TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days')
);
CREATE INDEX IF NOT EXISTS idx_carteles_zone ON carteles(zone);
CREATE INDEX IF NOT EXISTS idx_carteles_categoria ON carteles(categoria);
CREATE INDEX IF NOT EXISTS idx_carteles_created ON carteles(created_at DESC);