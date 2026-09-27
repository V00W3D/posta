import { defineConfig } from 'drizzle-kit';

// Con `db:push` sincronizás el schema directo, sin archivos de migración.
// (`generate` queda para cuando quieras versiones: defensa, prod.)
export default defineConfig({
	schema: './src/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DATABASE_URL ?? '' }
});
