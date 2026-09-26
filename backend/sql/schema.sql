-- TYPE: Declarative/Data
-- ROLE: Esquema de base de datos PostgreSQL para Posta (TFI - UTN-FRT).
-- RESPONSIBILITY: Declarar la estructura relacional (BCNF: claves que determinan
--                 todo, sin dependencias parciales ni transitivas), integridad
--                 referencial, triggers de automatización, índices y vistas.
-- NOTA: Archivo idempotente destructivo para desarrollo local (DROP ... CASCADE y recrea).
--       En producción se aplica mediante herramientas de migración controladas.

-- ============================================================================
-- ÍNDICE DE SECCIONES DEL ESQUEMA
-- ============================================================================
-- 1. LIMPIEZA / RESET (Ambiente de desarrollo)
-- 2. EXTENSIONES
-- 3. TABLAS DE TIPOS Y CATÁLOGOS BASE (Diccionarios / Dominios cerrados)
-- 4. DOMINIO DE USUARIOS Y AUTENTICACIÓN
-- 5. DOMINIO DE DISPOSITIVOS Y SESIONES
-- 6. DOMINIO DE TOKENS TEMPORALES (Verificaciones y Recuperación)
-- 7. DOMINIO PRINCIPAL: POSTAS Y CONTENIDOS (La entidad central del sistema)
-- 8. DOMINIO DE AGENTE / BORRADORES (IA conversacional)
-- 9. TRIGGERS Y FUNCIONES DE AUTOMATIZACIÓN
-- 10. VISTAS CONSOLIDADAS DE LECTURA (Queries optimizadas para la API)
-- ============================================================================


-- ============================================================================
-- 1. LIMPIEZA / RESET (Ambiente de desarrollo)
-- ============================================================================
DROP VIEW IF EXISTS v_sessions_active CASCADE;
DROP VIEW IF EXISTS v_user_devices CASCADE;
DROP VIEW IF EXISTS v_users_full CASCADE;
DROP VIEW IF EXISTS v_postas_activas CASCADE;

DROP TABLE IF EXISTS posta_mensajes CASCADE;
DROP TABLE IF EXISTS plantillas CASCADE;
DROP TABLE IF EXISTS posta_borrador_mensajes CASCADE;
DROP TABLE IF EXISTS posta_borradores CASCADE;
DROP TABLE IF EXISTS posta_items CASCADE;
DROP TABLE IF EXISTS postas CASCADE;
DROP TABLE IF EXISTS user_tokens CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS devices CASCADE;
DROP TABLE IF EXISTS user_names CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS zones CASCADE;
DROP TABLE IF EXISTS categorias CASCADE;
DROP TABLE IF EXISTS device_types CASCADE;
DROP TABLE IF EXISTS sexes CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
-- Legado de diseños anteriores (ya fuera del schema; se limpian en el reset):
DROP TABLE IF EXISTS genders CASCADE;
DROP TABLE IF EXISTS nationalities CASCADE;
DROP TABLE IF EXISTS carteles CASCADE;
DROP TABLE IF EXISTS email_verifications CASCADE;
DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS phone_verifications CASCADE;
DROP TABLE IF EXISTS user_last_names CASCADE;

DROP FUNCTION IF EXISTS fn_set_updated_at CASCADE;
DROP FUNCTION IF EXISTS fn_sync_deleted CASCADE;
DROP FUNCTION IF EXISTS fn_default_role CASCADE;
DROP FUNCTION IF EXISTS fn_rotate_session CASCADE;


-- ============================================================================
-- 2. EXTENSIONES
-- ============================================================================
-- pgcrypto: soporte para generación de identificadores UUIDv4 (gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ============================================================================
-- 3. TABLAS DE TIPOS Y CATÁLOGOS BASE (Diccionarios / Lookups)
-- ============================================================================
-- [NOTA PARA LECTURA]: Estas tablas son diccionarios de datos de solo lectura
-- operativa. Definen los tipos y catálogos válidos del sistema. No representan
-- entidades dinámicas creadas recurrentemente por usuarios comunes.

-- ----------------------------------------------------------------------------
-- 3.1. Roles de usuario
-- Define el nivel de privilegios y autorización en el sistema (RBAC mínimo).
-- Valores estándar: 'admin', 'user'.
-- ----------------------------------------------------------------------------
CREATE TABLE roles (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3.2. Sexos
-- Catálogo de sexo. Campo opcional en el perfil de usuario.
-- ----------------------------------------------------------------------------
CREATE TABLE sexes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3.3. Tipos de Dispositivo
-- Clasificación de las plataformas clientes que consumen la API ('desktop', 'web', 'mobile').
-- ----------------------------------------------------------------------------
CREATE TABLE device_types (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE CHECK (name IN ('desktop', 'web', 'mobile')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3.4. Categorías de Postas
-- Catálogo único del dominio de publicación. 
-- slug: Identificador canónico en snake_case para la API y frontend.
-- accent_hex & icon: Metadatos estéticos de presentación para la UI (Lucide icon, color hex).
-- active: Permite deshabilitar categorías sin romper integridad referencial histórica.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 3.5. Zonas Geográficas Verificadas
-- Polígonos de delimitación urbana para validar publicaciones hiperlocales.
-- boundary: Estructura GeoJSON/Array de coordenadas [[lat, lng], ...] evaluadas
--           mediante el algoritmo point-in-polygon (sin dependencia obligada de PostGIS).
--           NULL = zona nombrada sin polígono: existe en catálogo y banderas,
--           pero no verifica ni auto-resuelve (verificar/autoresolve solo miran
--           filas con boundary NOT NULL; fuera = fuera aunque la ciudad exista
--           por nombre, el vecino igual puede escribirla a mano).
-- ----------------------------------------------------------------------------
CREATE TABLE zones (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code       TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_]{2,12}$'),
    name       TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 120),
    kind       TEXT NOT NULL DEFAULT 'ciudad',
    country    TEXT NOT NULL DEFAULT 'AR',
    boundary   JSONB,
    source     TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- ============================================================================
-- 4. DOMINIO DE USUARIOS Y AUTENTICACIÓN
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 4.1. Usuarios (Entidad principal de identidad)
-- Almacena credenciales, estado de cuenta y vínculos a catálogos base.
-- pass_hash: Hash de contraseña utilizando Argon2id (formato PHC).
-- vemail / vphone: Dirección o teléfono una vez verificado exitosamente.
-- deleted / deleted_at: Implementación de borrado lógico (soft-delete).
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username          TEXT NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 30),
    pass_hash         TEXT NOT NULL,
    email             TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    vemail            TEXT UNIQUE,
    phone             TEXT UNIQUE,
    vphone            TEXT UNIQUE,
    role_id           UUID NOT NULL REFERENCES roles(id),
    sex_id            UUID REFERENCES sexes(id),
    deleted           BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at        TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);

-- ----------------------------------------------------------------------------
-- 4.2. Nombres de Usuario (BCNF - clave completa determina todo)
-- Unifica nombres y apellidos de una persona en una sola tabla ordenada:
--   - 'first': Primer nombre (restringido a máximo 1 por usuario).
--   - 'additional': Segundos nombres o nombres compuestos intermedios.
--   - 'last': Apellidos (en orden por position).
-- ----------------------------------------------------------------------------
CREATE TABLE user_names (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('first', 'additional', 'last')),
    name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    position   SMALLINT NOT NULL CHECK (position > 0),
    UNIQUE (user_id, kind, position)
);
CREATE UNIQUE INDEX uq_user_names_first ON user_names(user_id) WHERE kind = 'first';


-- ============================================================================
-- 5. DOMINIO DE DISPOSITIVOS Y SESIONES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 5.1. Dispositivos (Clientes físicos o navegadores conocidos)
-- fingerprint_hash: SHA-256 de atributos estables del cliente (no depende de la IP).
-- last_ip / last_user_agent: Datos de auditoría para detección de anomalías.
-- ----------------------------------------------------------------------------
CREATE TABLE devices (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_type_id    UUID NOT NULL REFERENCES device_types(id),
    fingerprint_hash  TEXT NOT NULL UNIQUE CHECK (char_length(fingerprint_hash) = 64),
    last_ip           INET,
    last_user_agent   TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5.2. Sesiones de Usuario
-- Almacena tokens opacos Bearer hasheados en base de datos (arquitectura JWT-less).
-- Regla de negocio: 1 sola sesión activa por combinación (usuario + dispositivo).
-- Al iniciar sesión en un dispositivo conocido, se revoca la sesión anterior (vía trigger).
-- ----------------------------------------------------------------------------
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


-- ============================================================================
-- 6. DOMINIO DE TOKENS TEMPORALES (Unificados)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 6.1. Tokens de Usuario
-- Tabla genérica y compacta que centraliza los tokens temporales de ciclo de vida:
--   - 'email_verification': Confirmación de correo electrónico.
--   - 'phone_verification': Validación de número telefónico.
--   - 'password_reset': Recuperación de credenciales.
-- payload: Información contextual transitoria (ej. el nuevo email antes de confirmar).
-- ----------------------------------------------------------------------------
CREATE TABLE user_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('email_verification', 'phone_verification', 'password_reset')),
    token_hash TEXT NOT NULL UNIQUE,
    payload    TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_tokens_user ON user_tokens(user_id, kind);
CREATE UNIQUE INDEX uq_user_tokens_pending ON user_tokens(user_id, kind) WHERE used_at IS NULL;


-- ============================================================================
-- 7. DOMINIO PRINCIPAL: POSTAS Y CONTENIDOS (Entidad de negocio central)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 7.1. Postas
-- Unidad atómica y pública de información en la aplicación ("lo que se postea").
-- Contiene el encabezado principal, estado de resolución, zona asignada y ciclo de vida.
-- regla_resolucion:
--   - 'expira': La posta vence automáticamente cumplido expires_at.
--   - 'claim': El autor o un tercero marca la posta como resuelta (ej. objeto encontrado).
--   - 'consenso': Requiere validación comunitaria.
--   - 'fija': No expira (expires_at NULL); vive hasta que el autor la resuelva o borre.
-- expires_at NULL = fija, sin vencimiento: las lecturas activas filtran
-- `expires_at IS NULL OR expires_at > now()`.
-- ----------------------------------------------------------------------------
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
    pos_x            DOUBLE PRECISION CHECK (pos_x IS NULL OR (pos_x BETWEEN -100000 AND 100000)),
    pos_y            DOUBLE PRECISION CHECK (pos_y IS NULL OR (pos_y BETWEEN -100000 AND 100000)),
    regla_resolucion TEXT NOT NULL DEFAULT 'expira' CHECK (regla_resolucion IN ('consenso','claim','expira','fija')),
    resolved         BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    reservada_por    UUID REFERENCES users(id) ON DELETE SET NULL,
    reservada_at     TIMESTAMPTZ,
    deleted          BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at       TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at       TIMESTAMPTZ DEFAULT (now() + interval '30 days'),
    estilo           JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_postas_zone ON postas(zone);
CREATE INDEX IF NOT EXISTS idx_postas_categoria_id ON postas(categoria_id);
CREATE INDEX IF NOT EXISTS idx_postas_created ON postas(created_at DESC);

-- ----------------------------------------------------------------------------
-- 7.2. Items de Posta (Contenido polimórfico unificado)
-- Permite adjuntar N elementos multimedia, temporales, espaciales o atributos a una posta.
-- Sustituye la necesidad de tablas satélite rígidas.
-- kind:
--   - 'location':  data: { "lat": -26.83, "lng": -65.20, "zone": "SMT" }
--   - 'date':      data: { "start": "2026-10-01T20:00:00Z", "end": "..." }
--   - 'url':       data: { "url": "https://..." }
--   - 'image':     data: { "url": "...", "caption": "..." }
--   - 'attribute': data: { "key": "precio", "value": "1500" }
-- ----------------------------------------------------------------------------
CREATE TABLE posta_items (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('location', 'date', 'url', 'image', 'attribute')),
    label      TEXT,
    data       JSONB NOT NULL DEFAULT '{}'::jsonb,
    position   SMALLINT NOT NULL CHECK (position > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (posta_id, kind, position)
);
CREATE INDEX IF NOT EXISTS idx_posta_items_lookup ON posta_items(posta_id, kind);


-- ----------------------------------------------------------------------------
-- 7.3. Mensajes del chat por posta (todas las categorías)
-- Charla entre vecinos sobre una posta activa: cualquier logueado puede
-- escribir (no solo el autor); el lector IA solo propone, nunca ejecuta.
-- ----------------------------------------------------------------------------
CREATE TABLE posta_mensajes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    posta_id   UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
    author_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cuerpo     TEXT NOT NULL CHECK (char_length(cuerpo) BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_posta_mensajes_posta ON posta_mensajes(posta_id, created_at);

-- ----------------------------------------------------------------------------
-- 7.4. Plantillas por categoría (esquema de items exigidos)
-- Una fila por categoría: lista de items {kind, key, label_es, required, hint}.
-- kind: location|date|url|image|attribute. Lista vacía = texto libre.
-- ----------------------------------------------------------------------------
CREATE TABLE plantillas (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    categoria_id UUID NOT NULL UNIQUE REFERENCES categorias(id) ON DELETE CASCADE,
    esquema      JSONB NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- ============================================================================
-- 8. DOMINIO DE AGENTE / BORRADORES (IA Conversacional con Candle)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 8.1. Borradores de Posta
-- Mantiene el estado interactivo cuando la IA (Candle) dialoga con el usuario
-- para redactar una posta asistida antes de su confirmación final.
-- estado: 'pendiente' -> 'aprobado' (se inserta en postas) o 'descartado'.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 8.2. Mensajes del Borrador
-- Transcripción y turnos del diálogo conversacional entre el usuario y el agente de IA.
-- ----------------------------------------------------------------------------
CREATE TABLE posta_borrador_mensajes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    borrador_id  UUID NOT NULL REFERENCES posta_borradores(id) ON DELETE CASCADE,
    rol          TEXT NOT NULL CHECK (rol IN ('usuario', 'agente')),
    contenido    TEXT NOT NULL,
    position     SMALLINT NOT NULL CHECK (position > 0),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (borrador_id, position)
);


-- ============================================================================
-- 9. TRIGGERS Y FUNCIONES DE AUTOMATIZACIÓN
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 9.1. Actualización automática de updated_at
-- ----------------------------------------------------------------------------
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

CREATE TRIGGER trg_postas_updated
    BEFORE UPDATE ON postas
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_posta_borradores_updated
    BEFORE UPDATE ON posta_borradores
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- ----------------------------------------------------------------------------
-- 9.2. Sincronización automática de borrado lógico (soft-delete)
-- Si se asigna fecha a deleted_at, marca deleted = true automáticamente y viceversa.
-- ----------------------------------------------------------------------------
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

CREATE TRIGGER trg_postas_deleted
    BEFORE UPDATE OF deleted_at ON postas
    FOR EACH ROW EXECUTE FUNCTION fn_sync_deleted();

-- ----------------------------------------------------------------------------
-- 9.3. Asignación automática de rol 'user' por defecto
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 9.4. Rotación de sesiones por dispositivo
-- Asegura que un usuario solo conserve 1 sesión activa por dispositivo registrado.
-- ----------------------------------------------------------------------------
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


-- ============================================================================
-- 10. VISTAS CONSOLIDADAS DE LECTURA (API View Layer)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 10.1. Vista de Usuario Completo (v_users_full)
-- Agrega nombres, apellidos y relaciones de catálogo en un solo registro plano.
-- ----------------------------------------------------------------------------
CREATE VIEW v_users_full AS
SELECT
    u.id,
    u.username,
    u.email,
    u.vemail,
    u.phone,
    u.vphone,
    r.name AS role,
    g.name AS sex,
    (SELECT name FROM user_names WHERE user_id = u.id AND kind = 'first' ORDER BY position LIMIT 1) AS first_name,
    (SELECT string_agg(name, ' ' ORDER BY position)
       FROM user_names WHERE user_id = u.id AND kind = 'additional') AS additional_names,
    (SELECT string_agg(name, ' ' ORDER BY position)
       FROM user_names WHERE user_id = u.id AND kind = 'last') AS last_names,
    u.deleted,
    u.deleted_at,
    u.created_at
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN sexes g ON g.id = u.sex_id
ORDER BY u.id;

-- ----------------------------------------------------------------------------
-- 10.2. Vista de Sesiones Activas (v_sessions_active)
-- Sesiones no revocadas y vigentes con datos del cliente resueltos.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 10.3. Vista de Dispositivos por Usuario (v_user_devices)
-- Relaciona el historial de dispositivos asociados al usuario y su sesión actual.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 10.4. Vista de Postas Activas (v_postas_activas)
-- Principal vista consumida por el feed de la aplicación.
-- Filtra postas vigentes (no borradas, no resueltas y no expiradas),
-- vinculando autor y metadatos de categoría.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_postas_activas AS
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
    p.foto,
    p.lat,
    p.lng,
    p.zone,
    p.pos_x,
    p.pos_y,
    p.regla_resolucion,
    p.resolved,
    (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada,
    p.estilo::TEXT AS estilo,
    p.created_at,
    p.expires_at
FROM postas p
JOIN users u ON u.id = p.author_id
JOIN categorias c ON c.id = p.categoria_id
WHERE p.deleted = FALSE
  AND p.resolved = FALSE
  AND (p.expires_at IS NULL OR p.expires_at > now());
