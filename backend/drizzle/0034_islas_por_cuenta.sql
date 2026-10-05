-- ISLA-01 paso 1 (aditivo): coordenadas de isla por cuenta en users y grupos.
-- Nulables en transición; UNIQUE por tabla. Tolerancia: valores generados en
-- espiral entera con offset +10000 en x, igualdad exacta basta (sin épsilon).
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isla_x" double precision;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isla_y" double precision;
--> statement-breakpoint
ALTER TABLE "grupos" ADD COLUMN IF NOT EXISTS "isla_x" double precision;
--> statement-breakpoint
ALTER TABLE "grupos" ADD COLUMN IF NOT EXISTS "isla_y" double precision;
--> statement-breakpoint
-- Backfill users: espiral (0,0),+x,+y,-x×2,-y×2,+x×3… con offset +10000 en x,
-- en orden de created_at (determinista). Solo filas sin isla.
DO $$
DECLARE
  r RECORD;
  vx INT := 0; vy INT := 0; paso INT := 1; dir INT := 0; rest INT := 0; primero BOOL := TRUE;
  cx INT; cy INT;
BEGIN
  FOR r IN SELECT id FROM users WHERE isla_x IS NULL ORDER BY created_at, id LOOP
    LOOP
      IF primero THEN primero := FALSE; cx := 0; cy := 0;
      ELSE
        IF rest = 0 THEN IF dir < 2 THEN rest := paso; ELSE rest := paso + 1; END IF; END IF;
        IF dir = 0 THEN vx := vx + 1; ELSIF dir = 1 THEN vy := vy + 1; ELSIF dir = 2 THEN vx := vx - 1; ELSE vy := vy - 1; END IF;
        rest := rest - 1;
        IF rest = 0 THEN dir := (dir + 1) % 4; IF dir = 0 THEN paso := paso + 2; END IF; END IF;
        cx := vx; cy := vy;
      END IF;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE isla_x = (cx + 10000)::float8 AND isla_y = cy::float8);
    END LOOP;
    UPDATE users SET isla_x = (cx + 10000)::float8, isla_y = cy::float8 WHERE id = r.id;
  END LOOP;
END $$;
--> statement-breakpoint
-- Backfill grupos: misma espiral continuando la secuencia de users (grilla
-- propia separada compartida por cuentas: el offset +10000 evita chocar con parcelas).
DO $$
DECLARE
  r RECORD;
  vx INT := 0; vy INT := 0; paso INT := 1; dir INT := 0; rest INT := 0; primero BOOL := TRUE;
  cx INT; cy INT;
  usados INT;
BEGIN
  SELECT COUNT(*) INTO usados FROM users WHERE isla_x IS NOT NULL;
  FOR i IN 1..usados LOOP
    IF primero THEN primero := FALSE;
    ELSE
      IF rest = 0 THEN IF dir < 2 THEN rest := paso; ELSE rest := paso + 1; END IF; END IF;
      IF dir = 0 THEN vx := vx + 1; ELSIF dir = 1 THEN vy := vy + 1; ELSIF dir = 2 THEN vx := vx - 1; ELSE vy := vy - 1; END IF;
      rest := rest - 1;
      IF rest = 0 THEN dir := (dir + 1) % 4; IF dir = 0 THEN paso := paso + 2; END IF; END IF;
    END IF;
  END LOOP;
  FOR r IN SELECT id FROM grupos WHERE isla_x IS NULL ORDER BY created_at, id LOOP
    LOOP
      IF primero THEN primero := FALSE; cx := 0; cy := 0;
      ELSE
        IF rest = 0 THEN IF dir < 2 THEN rest := paso; ELSE rest := paso + 1; END IF; END IF;
        IF dir = 0 THEN vx := vx + 1; ELSIF dir = 1 THEN vy := vy + 1; ELSIF dir = 2 THEN vx := vx - 1; ELSE vy := vy - 1; END IF;
        rest := rest - 1;
        IF rest = 0 THEN dir := (dir + 1) % 4; IF dir = 0 THEN paso := paso + 2; END IF; END IF;
        cx := vx; cy := vy;
      END IF;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM grupos WHERE isla_x = (cx + 10000)::float8 AND isla_y = cy::float8);
    END LOOP;
    UPDATE grupos SET isla_x = (cx + 10000)::float8, isla_y = cy::float8 WHERE id = r.id;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_isla_xy" ON "users" ("isla_x", "isla_y");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_grupos_isla_xy" ON "grupos" ("isla_x", "isla_y");
