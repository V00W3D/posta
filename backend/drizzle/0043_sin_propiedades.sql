-- 0043: mueren las propiedades; la visibilidad personalizada excluye por post.
ALTER TABLE "postas" DROP CONSTRAINT IF EXISTS "postas_propiedades_check";
ALTER TABLE "postas" DROP COLUMN IF EXISTS "propiedades";
CREATE TABLE IF NOT EXISTS "post_ocultos" (
	"post_id" uuid NOT NULL REFERENCES "postas"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	CONSTRAINT "post_ocultos_pk" PRIMARY KEY ("post_id", "user_id")
);
