// TYPE: Contract
// ROLE: Vista de compatibilidad de la config tipada (env Valibot).
// RESPONSIBILITY: Exponer Config/corsOrígenes derivados de env sin leer process.env.
// DEFINED: loadConfig, Config, DEFAULT_ORIGINS, isCorsOpen, origenPermitido.

/**
 * Compatibilidad: la fuente real es `config/env.ts` (const `env`).
 * `FRONTEND_URL` manda como único origen CORS; `CORS_ORIGINS` murió.
 */
import { env } from './env.ts';

export interface Config {
	databaseUrl: string;
	bindAddr: string;
	port: number;
	poolMax: number;
	corsOrigins: string[];
	vozModel?: string;
	logLevel: string;
}

export const DEFAULT_ORIGINS = ['http://localhost:1420', 'http://127.0.0.1:1420'];

export function loadConfig(): Config {
	return {
		databaseUrl: env.PG_URL,
		bindAddr: `127.0.0.1:${env.PORT}`,
		port: env.PORT,
		poolMax: env.POOL_MAX,
		corsOrigins: [env.FRONTEND_URL],
		vozModel: env.VOZ_MODEL,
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
