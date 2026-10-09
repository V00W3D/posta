-- 0051: segundo factor TOTP (secreto + bandera de activo por usuario).
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secreto text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_activo boolean NOT NULL DEFAULT false;
