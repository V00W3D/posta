// TYPE: Contract
// ROLE: Vista de compatibilidad de la config tipada (env Valibot).
// RESPONSIBILITY: Exponer Config/corsOrígenes derivados de env sin leer process.env.
// DEFINED: loadConfig, Config, DEFAULT_ORIGINS, isCorsOpen, origenPermitido.

/**
 * Compatibilidad: la fuente real es `config/env.ts` (const `env`).
 * `FRONTEND_URL` manda como único origen CORS; `CORS_ORIGINS` murió.
 */
import { env } from './env.ts';

/**
 * Gemelo loopback: `localhost` y `127.0.0.1` son la misma máquina pero
 * distinto Origin para el navegador. Si el frontend es uno, se acepta el
 * otro para no bloquear por cómo se escribió la URL (dev local).
 */
function gemeloLoopback(url: string): string[] {
	const m = /^(https?):\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.exec(url);
	if (!m) return [];
	const gemelo = m[2] === 'localhost' ? '127.0.0.1' : 'localhost';
	return [`${m[1]}://${gemelo}${m[3] ?? ''}`];
}

export interface Config {
	databaseUrl: string;
	bindAddr: string;
	port: number;
	poolMax: number;
	corsOrigins: string[];
	logLevel: string;
}

export const DEFAULT_ORIGINS = ['http://localhost:1420', 'http://127.0.0.1:1420'];

export function loadConfig(): Config {
	return {
		databaseUrl: env.PG_URL,
		bindAddr: `127.0.0.1:${env.PORT}`,
		port: env.PORT,
		poolMax: env.POOL_MAX,
		corsOrigins: [env.FRONTEND_URL, ...gemeloLoopback(env.FRONTEND_URL)],
		logLevel: env.LOG_LEVEL
	};
}

export function isCorsOpen(origins: string[]): boolean {
	return origins.includes('*');
}

export function origenPermitido(origins: string[], origin?: string | null): boolean {
	if (!origin) return true;
	return isCorsOpen(origins) || origins.includes(origin);
}
