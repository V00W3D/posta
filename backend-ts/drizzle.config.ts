import { defineConfig } from 'drizzle-kit';

// Con `db:push` sincronizás el schema directo, sin archivos de migración.
// (`generate` queda para cuando quieras versiones: defensa, prod.)
// URL armada por partes como en src/config/env.ts (DATABASE_URL no se lee).
const host = process.env.PG_HOST ?? '127.0.0.1';
const port = process.env.PG_PORT ?? '5432';
const user = encodeURIComponent(process.env.PG_USER ?? '');
const pass = process.env.PG_PASS ? `:${encodeURIComponent(process.env.PG_PASS)}` : '';
const db = process.env.PG_DB ?? '';
const url = user && db ? `postgres://${user}${pass}@${host}:${port}/${db}` : '';

export default defineConfig({
	schema: './src/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url }
});
