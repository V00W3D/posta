# TYPE: Declarative/Data
# ROLE: Imagen única: build del frontend + backend Bun que sirve API y web.
# RESPONSIBILITY: Compilar el SvelteKit estático y dejarlo en /app/web para que
#                 el backend lo sirva (WEB_DIR), con migraciones al arrancar.
# DEFINES: etapas build / run. Proveedor y dominio los define el dueño.
FROM oven/bun:1.3-slim AS build
WORKDIR /app
# Monorepo: el lock y los workspaces viven en la raíz.
COPY package.json bun.lock ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN bun install --frozen-lockfile
COPY frontend ./frontend
WORKDIR /app/frontend
# Las tres las exige el prebuild (metadata, robots, seguridad).
ENV PUBLIC_ORIGIN=https://posta-7di3.onrender.com \
    SECURITY_CONTACT=mailto:seguridad@posta-7di3.onrender.com \
    PUBLIC_TUTOR="Ruth Diaz Lamberti"
RUN bun run build

FROM oven/bun:1.3-slim AS run
WORKDIR /app
ENV BUN_MODE=prod \
    PORT=10000 \
    WEB_DIR=/app/web
# Las dependencias se resuelven acá: con workspaces Bun no siempre hoistea todo
# a la raíz, y copiar sólo /app/node_modules dejó a `postgres` sin encontrar.
COPY package.json bun.lock ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN bun install --frozen-lockfile --production
COPY backend ./backend
COPY --from=build /app/frontend/build ./web
WORKDIR /app/backend
EXPOSE 10000
# Migraciones y catálogos al arrancar: una base nueva (Neon) queda funcional
# sin pasos manuales. El seed es idempotente.
CMD ["sh", "-c", "bun run db:migrate && bun run db:seed && bun run start"]
