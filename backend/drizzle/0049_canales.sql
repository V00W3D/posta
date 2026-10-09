-- 0049: canales fijos en vez de categorías administrables (CANAL-01).
-- Cada posta vive en un canal: global, mercado, eventos, ayuda, alertas o
-- sistema. Se migra el slug viejo al canal que corresponde y se sueltan la
-- tabla `categorias` y sus FK (plantillas pasa a clavearse por canal).
ALTER TABLE postas ADD COLUMN IF NOT EXISTS canal TEXT NOT NULL DEFAULT 'global';
DO $$ BEGIN
	IF to_regclass('public.categorias') IS NOT NULL THEN
		UPDATE postas p SET canal = CASE c.slug
			WHEN 'venta_oferta' THEN 'mercado'
			WHEN 'servicio' THEN 'mercado'
			WHEN 'ayuda_mutua' THEN 'ayuda'
			WHEN 'objetos_perdidos' THEN 'ayuda'
			WHEN 'alerta_reporte' THEN 'alertas'
			ELSE 'global'
		END
		FROM categorias c WHERE c.id = p.categoria_id AND p.canal = 'global';
	END IF;
END $$;
ALTER TABLE postas ALTER COLUMN canal DROP DEFAULT;
ALTER TABLE postas DROP CONSTRAINT IF EXISTS postas_canal_chk;
ALTER TABLE postas ADD CONSTRAINT postas_canal_chk
	CHECK (canal IN ('global','mercado','eventos','ayuda','alertas','sistema'));
ALTER TABLE postas DROP CONSTRAINT IF EXISTS postas_categoria_id_categorias_id_fk;
ALTER TABLE postas DROP COLUMN IF EXISTS categoria_id;
ALTER TABLE plantillas ADD COLUMN IF NOT EXISTS canal TEXT UNIQUE;
DELETE FROM plantillas;
ALTER TABLE plantillas DROP CONSTRAINT IF EXISTS plantillas_categoria_id_categorias_id_fk;
ALTER TABLE plantillas DROP COLUMN IF EXISTS categoria_id;
DROP TABLE IF EXISTS categorias;
