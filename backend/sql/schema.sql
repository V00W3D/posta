-- TYPE: Declarative/Data
-- ROLE: Esquema completo de la base de Posta en 1 solo archivo (sin migraciones).
-- RESPONSIBILITY: Declarar todas las tablas (5FN), triggers, UNIQUE, INDEX, VIEWS
--                 y datos base (roles, países, géneros, tipos de dispositivo).
-- DEFINES: users, user_names, user_last_names, roles, genders, nationalities,
--          devices, device_types, sessions, email_verifications,
--          phone_verifications, password_reset_tokens, categories, zones,
--          postas + triggers/views.
-- NOTA: Este archivo es idempotente DESTRUCTIVO en dev: DROP ... CASCADE y recrea.
--       En producción se aplica una sola vez por esquema.

-- ============================================================
-- Posta — esquema completo
-- ============================================================

-- ------------------------------------------------------------
-- LIMPIEZA (dev): borra todo en orden y recrea
-- ------------------------------------------------------------
DROP VIEW IF EXISTS v_sessions_active CASCADE;
DROP VIEW IF EXISTS v_user_devices CASCADE;
DROP VIEW IF EXISTS v_users_full CASCADE;
DROP VIEW IF EXISTS v_postas_activas CASCADE;
DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS phone_verifications CASCADE;
DROP TABLE IF EXISTS email_verifications CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS devices CASCADE;
DROP TABLE IF EXISTS device_types CASCADE;
DROP TABLE IF EXISTS posta_borrador_mensajes CASCADE;
DROP TABLE IF EXISTS posta_borradores CASCADE;
DROP TABLE IF EXISTS posta_atributos CASCADE;
DROP TABLE IF EXISTS posta_urls CASCADE;
DROP TABLE IF EXISTS posta_ubicaciones CASCADE;
DROP TABLE IF EXISTS posta_fechas CASCADE;
DROP TABLE IF EXISTS postas CASCADE;
DROP TABLE IF EXISTS categorias CASCADE;
DROP TABLE IF EXISTS user_last_names CASCADE;
DROP TABLE IF EXISTS user_names CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS genders CASCADE;
DROP TABLE IF EXISTS nationalities CASCADE;
DROP FUNCTION IF EXISTS fn_set_updated_at CASCADE;
DROP FUNCTION IF EXISTS fn_sync_deleted CASCADE;
DROP FUNCTION IF EXISTS fn_default_role CASCADE;
DROP FUNCTION IF EXISTS fn_rotate_session CASCADE;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- CATÁLOGOS (tablas base)
-- ============================================================

-- Roles del sistema: obligatorios admin y user
CREATE TABLE roles (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Género: OPCIONAL en el usuario, catálogo abierto
CREATE TABLE genders (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Nacionalidad: OBLIGATORIA, de aquí sale la posición inicial.
-- lat/lng = punto de referencia del país (para geolocalización inicial).
CREATE TABLE nationalities (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    iso2       CHAR(2) NOT NULL UNIQUE,
    name_spanish TEXT NOT NULL UNIQUE,
    lat        DOUBLE PRECISION,
    lng        DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tipos de dispositivo: desktop | web | mobile
CREATE TABLE device_types (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (name IN ('desktop', 'web', 'mobile')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Categorías del dominio: catálogo único
CREATE TABLE categorias (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug       TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9_]+$'),
    label_es   TEXT NOT NULL CHECK (char_length(label_es) BETWEEN 1 AND 60),
    label_en   TEXT NOT NULL CHECK (char_length(label_en) BETWEEN 1 AND 60),
    accent_hex TEXT NOT NULL CHECK (accent_hex ~* '^#[0-9a-f]{6}$'),
    icon       TEXT NOT NULL,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_categorias_active_sort ON categorias(active, sort_order);

-- Zonas verificadas de Posta: la cartelera es hiperlocal, una posta con
-- ubicación solo es válida si cae dentro de alguna zona (point-in-polygon).
-- boundary: anillo cerrado [[lat, lng], ...] con >= 3 puntos (sin PostGIS).
CREATE TABLE zones (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 120),
    kind       TEXT NOT NULL DEFAULT 'ciudad',
    boundary   JSONB NOT NULL,
    source     TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- USERS — la entidad persona (usuario o anónimo total)
-- ============================================================
CREATE TABLE users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username          TEXT NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 30),
    pass_hash         TEXT NOT NULL,
    email             TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    vemail            TEXT UNIQUE,
    phone             TEXT UNIQUE,
    vphone            TEXT UNIQUE,
    role_id           UUID NOT NULL REFERENCES roles(id),
    gender_id         UUID REFERENCES genders(id),
    nationality_id    UUID NOT NULL REFERENCES nationalities(id),
    deleted           BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at        TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Nombres: primer nombre (máx 1) y nombres adicionales (N) con posición
CREATE TABLE user_names (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('first', 'middle')),
    name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (user_id, kind, position)
);
CREATE UNIQUE INDEX uq_user_names_first ON user_names(user_id) WHERE kind = 'first';

-- Apellidos: N apellidos con posición
CREATE TABLE user_last_names (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_name  TEXT NOT NULL CHECK (char_length(last_name) BETWEEN 1 AND 100),
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (user_id, position)
);

-- ============================================================
-- DISPOSITIVOS — identidad de hardware/cliente
-- ============================================================
CREATE TABLE devices (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_type_id    UUID NOT NULL REFERENCES device_types(id),
    fingerprint_hash  TEXT NOT NULL UNIQUE CHECK (char_length(fingerprint_hash) = 64),
    last_ip           INET,
    last_user_agent   TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- SESIONES — N sesiones por usuario, 1 activa por dispositivo
-- ============================================================
CREATE TABLE sessions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_id          UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    token_hash         TEXT NOT NULL UNIQUE,
    refresh_token_hash TEXT UNIQUE,
    ip                 INET,
    user_agent         TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at         TIMESTAMPTZ NOT NULL,
    revoked_at         TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_device ON sessions(device_id);
CREATE UNIQUE INDEX uq_sessions_active_user_device
    ON sessions(user_id, device_id) WHERE revoked_at IS NULL;

-- ============================================================
-- VERIFICACIONES Y PASSWORDS
-- ============================================================
CREATE TABLE email_verifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    new_email  TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_email_verif_pending ON email_verifications(user_id) WHERE used_at IS NULL;

CREATE TABLE phone_verifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    new_phone  TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_phone_verif_pending ON phone_verifications(user_id) WHERE used_at IS NULL;

CREATE TABLE password_reset_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pwreset_user ON password_reset_tokens(user_id);

-- ============================================================
-- POSTAS — la entidad central de la aplicación
-- ============================================================
CREATE TABLE postas (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    categoria_id     UUID NOT NULL REFERENCES categorias(id),
    titulo           TEXT NOT NULL CHECK (char_length(titulo) BETWEEN 3 AND 120),
    cuerpo           TEXT NOT NULL DEFAULT '' CHECK (char_length(cuerpo) <= 2000),
    tag              TEXT,
    foto             TEXT,
    lat              DOUBLE PRECISION CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90)),
    lng              DOUBLE PRECISION CHECK (lng IS NULL OR (lng BETWEEN -180 AND 180)),
    zone             TEXT,
    regla_resolucion TEXT NOT NULL DEFAULT 'expira' CHECK (regla_resolucion IN ('consenso','claim','expira')),
    resolved         BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    deleted          BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at       TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at       TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days')
);
CREATE INDEX IF NOT EXISTS idx_postas_zone ON postas(zone);
CREATE INDEX IF NOT EXISTS idx_postas_categoria_id ON postas(categoria_id);
CREATE INDEX IF NOT EXISTS idx_postas_created ON postas(created_at DESC);

CREATE TRIGGER trg_postas_updated
    BEFORE UPDATE ON postas
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_postas_deleted
    BEFORE UPDATE OF deleted_at ON postas
    FOR EACH ROW EXECUTE FUNCTION fn_sync_deleted();

-- N fechas opcionales por posta
CREATE TABLE posta_fechas (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    etiqueta   TEXT,
    inicio     TIMESTAMPTZ NOT NULL,
    fin        TIMESTAMPTZ,
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (posta_id, position)
);

-- N ubicaciones opcionales adicionales por posta
CREATE TABLE posta_ubicaciones (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    etiqueta   TEXT,
    lat        DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng        DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
    zone       TEXT,
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (posta_id, position)
);

-- N urls por posta
CREATE TABLE posta_urls (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    etiqueta   TEXT,
    url        TEXT NOT NULL,
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (posta_id, position)
);

-- Atributos libres clave/valor
CREATE TABLE posta_atributos (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    clave      TEXT NOT NULL,
    valor      TEXT NOT NULL,
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (posta_id, position)
);

-- ============================================================
-- BORRADORES DE POSTAS (conversacional / agente)
-- ============================================================
CREATE TABLE posta_borradores (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    autor_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    estado               TEXT NOT NULL DEFAULT 'pendiente'
                              CHECK (estado IN ('pendiente', 'aprobado', 'descartado')),
    contenido            JSONB NOT NULL DEFAULT '{}'::jsonb,
    posta_resultante_id  UUID REFERENCES postas(id) ON DELETE SET NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_posta_borradores_pendientes
    ON posta_borradores(autor_id) WHERE estado = 'pendiente';

CREATE TRIGGER trg_posta_borradores_updated
    BEFORE UPDATE ON posta_borradores
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TABLE posta_borrador_mensajes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    borrador_id  UUID NOT NULL REFERENCES posta_borradores(id) ON DELETE CASCADE,
    rol          TEXT NOT NULL CHECK (rol IN ('usuario', 'agente')),
    contenido    TEXT NOT NULL,
    position     SMALLINT NOT NULL CHECK (position > 0),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (borrador_id, position)
);

-- ============================================================
-- TRIGGERS GENERALES
-- ============================================================

CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE OR REPLACE FUNCTION fn_sync_deleted()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
        NEW.deleted = (NEW.deleted_at IS NOT NULL);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_deleted
    BEFORE UPDATE OF deleted_at ON users
    FOR EACH ROW EXECUTE FUNCTION fn_sync_deleted();

CREATE OR REPLACE FUNCTION fn_default_role()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role_id IS NULL THEN
        SELECT id INTO NEW.role_id FROM roles WHERE name = 'user';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_default_role
    BEFORE INSERT ON users
    FOR EACH ROW EXECUTE FUNCTION fn_default_role();

CREATE OR REPLACE FUNCTION fn_rotate_session()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.revoked_at IS NULL THEN
        UPDATE sessions
           SET revoked_at = now()
         WHERE user_id = NEW.user_id
           AND device_id = NEW.device_id
           AND revoked_at IS NULL
           AND id <> NEW.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sessions_rotate
    BEFORE INSERT ON sessions
    FOR EACH ROW EXECUTE FUNCTION fn_rotate_session();

-- ============================================================
-- VISTAS
-- ============================================================

CREATE VIEW v_users_full AS
SELECT
    u.id,
    u.username,
    u.email,
    u.vemail,
    u.phone,
    u.vphone,
    r.name AS role,
    g.name AS gender,
    n.iso2 AS nationality_iso2,
    n.name_spanish AS nationality,
    n.lat AS nationality_lat,
    n.lng AS nationality_lng,
    (SELECT name FROM user_names WHERE user_id = u.id AND kind = 'first' ORDER BY position LIMIT 1) AS first_name,
    (SELECT string_agg(name, ' ' ORDER BY position)
       FROM user_names WHERE user_id = u.id AND kind = 'middle') AS middle_names,
    (SELECT string_agg(last_name, ' ' ORDER BY position)
       FROM user_last_names WHERE user_id = u.id) AS last_names,
    u.deleted,
    u.deleted_at,
    u.created_at
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN genders g ON g.id = u.gender_id
LEFT JOIN nationalities n ON n.id = u.nationality_id
ORDER BY u.id;

CREATE VIEW v_sessions_active AS
SELECT
    s.id,
    s.user_id,
    u.username,
    d.id AS device_id,
    dt.name AS device_type,
    s.ip,
    s.user_agent,
    s.created_at,
    s.last_seen_at,
    s.expires_at,
    s.revoked_at
FROM sessions s
JOIN users u ON u.id = s.user_id
JOIN devices d ON d.id = s.device_id
JOIN device_types dt ON dt.id = d.device_type_id
WHERE s.revoked_at IS NULL AND s.expires_at > now();

CREATE VIEW v_user_devices AS
SELECT
    s.user_id,
    u.username,
    d.id AS device_id,
    dt.name AS device_type,
    d.fingerprint_hash,
    d.last_ip,
    d.last_seen_at AS device_last_seen,
    s.id AS session_id,
    s.created_at AS session_created
FROM sessions s
JOIN users u ON u.id = s.user_id
JOIN devices d ON d.id = s.device_id
JOIN device_types dt ON dt.id = d.device_type_id
WHERE s.revoked_at IS NULL AND s.expires_at > now();

-- Postas activas
CREATE VIEW v_postas_activas AS
SELECT
    p.id,
    p.author_id,
    u.username AS author_username,
    c.slug AS categoria,
    c.label_es AS categoria_label_es,
    c.label_en AS categoria_label_en,
    c.accent_hex AS categoria_accent_hex,
    c.icon AS categoria_icon,
    p.titulo,
    p.cuerpo,
    p.tag,
    p.lat,
    p.lng,
    p.zone,
    p.regla_resolucion,
    p.resolved,
    p.created_at,
    p.expires_at
FROM postas p
JOIN users u ON u.id = p.author_id
JOIN categorias c ON c.id = p.categoria_id
WHERE p.deleted = FALSE
  AND p.resolved = FALSE
  AND p.expires_at > now();
