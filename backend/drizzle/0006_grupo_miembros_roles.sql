ALTER TABLE "grupo_miembros" ALTER COLUMN "rol" SET DEFAULT 'miembro';
--> statement-breakpoint
ALTER TABLE "grupo_miembros" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "grupo_miembros" ADD CONSTRAINT "ck_grupo_miembros_rol" CHECK ("rol" IN ('owner','admin','miembro'));
--> statement-breakpoint
ALTER TABLE "grupo_miembros" ADD CONSTRAINT "ck_grupo_miembros_estado" CHECK ("estado" IN ('activo','invitado','solicitud'));
--> statement-breakpoint
-- DOWN: ALTER TABLE "grupo_miembros" DROP CONSTRAINT "ck_grupo_miembros_estado"; ALTER TABLE "grupo_miembros" DROP CONSTRAINT "ck_grupo_miembros_rol"; ALTER TABLE "grupo_miembros" DROP COLUMN "updated_at"; ALTER TABLE "grupo_miembros" ALTER COLUMN "rol" SET DEFAULT 'owner';
