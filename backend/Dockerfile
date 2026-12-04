# TYPE: Declarative/Data
# ROLE: Imagen del backend para despliegue como contenedor.
# RESPONSIBILITY: Definir build y arranque del backend Bun (Hono + PostgreSQL).
# DEFINES: Etapas deps/run; migraciones al arrancar; volumen para medios.
# Proveedor y dominio PENDIENTES del dueño (DEC-07): sin valores reales acá.
FROM oven/bun:1.3-slim AS deps
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.3-slim AS run
WORKDIR /app
ENV BUN_MODE=prod PORT=8081
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
COPY drizzle ./drizzle
COPY drizzle.config.ts package.json tsconfig.json ./
EXPOSE 8081
# Las migraciones corren al arrancar: el contenedor no sirve un esquema viejo.
# MEDIOS_DIR tiene que apuntar a un volumen: las fotos viven en disco.
CMD ["sh", "-c", "bun run db:migrate && bun run start"]
