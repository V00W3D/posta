# TYPE: Declarative/Data
# ROLE: Imagen del backend para despliegue como contenedor.
# RESPONSIBILITY: Definir build y arranque del backend Bun con migraciones hacia adelante.
# DEFINES: Etapas deps/build/run; CMD bun start + migrate externo documentado.
# Proveedor y dominio PENDIENTES del dueño (DEC-07): sin valores reales acá.
FROM oven/bun:1.3-slim AS deps
WORKDIR /app
COPY package.json bun.lock* ./
COPY shared/package.json shared/
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.3-slim AS run
WORKDIR /app
ENV BUN_MODE=prod PORT=8081
COPY --from=deps /app/node_modules ./node_modules
COPY shared ../shared
COPY src ./src
COPY drizzle ./drizzle
COPY drizzle.config.ts package.json ./
EXPOSE 8081
# Migraciones y respaldo se ejecutan ANTES de publicar (docs/despliegue.md):
# 1. bun run db:backup  2. bun run db:migrate  3. desplegar esta imagen.
CMD ["bun", "run", "start"]
