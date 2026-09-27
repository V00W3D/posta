// TYPE: Contract
// ROLE: Esquema Valibot del entorno y única fuente de configuración.
// RESPONSIBILITY: Parsear el entorno una vez y exponer la const tipada env + PG_URL.
// DEFINED: EnvSchema, parseEnv, env, PG_URL.

/**
 * Única fuente de configuración del backend-ts.
 * `pgsql.ts` toma de acá `PG_URL` y nunca más arma la URL por su lado;
 * `DATABASE_URL` no se lee en ningún lado.
 */
import * as v from 'valibot';

function entero(def: string) {
	return v.pipe(
		v.optional(v.string(), def),
		v.transform((s) => Number(s)),
		v.check((n) => Number.isInteger(n), 'debe ser un entero')
	);
}

// Booleano de entorno: ausente → default; acepta 1/0/true/false.
function booleano(def: boolean) {
	return v.pipe(
		v.optional(v.string(), def ? '1' : '0'),
		v.transform((s) => s === '1' || s.toLowerCase() === 'true'),
		v.boolean()
	);
}

const BaseSchema = v.object({
	PG_HOST: v.optional(v.string(), '127.0.0.1'),
	PG_PORT: entero('5432'),
	PG_USER: v.pipe(v.string(), v.minLength(1, 'PG_USER es requerida')),
	PG_PASS: v.optional(v.string(), ''),
	PG_DB: v.pipe(v.string(), v.minLength(1, 'PG_DB es requerida')),
	BUN_MODE: v.optional(v.picklist(['dev', 'prod']), 'dev'),
	PORT: entero('8081'),
	FRONTEND_URL: v.optional(v.string(), ''),
	COOKIE_SECURE: v.optional(v.string(), ''),
	POOL_MAX: entero('5'),
	LOG_LEVEL: v.optional(v.string(), 'info'),
	VOZ_MODEL: v.optional(v.string(), '')
});

export type Env = {
	PG_HOST: string;
	PG_PORT: number;
	PG_USER: string;
	PG_PASS: string;
	PG_DB: string;
	BUN_MODE: 'dev' | 'prod';
	PORT: number;
	FRONTEND_URL: string;
	COOKIE_SECURE: boolean;
	POOL_MAX: number;
	LOG_LEVEL: string;
	VOZ_MODEL?: string;
	/** postgres://user:pass@host:port/db con el password encodeado. */
	PG_URL: string;
};

export const EnvSchema = BaseSchema;

/** Parsea un entorno crudo (puro: sin DB, testeable). Falla con mensaje claro si falta un requerido. */
export function parseEnv(crudo: Record<string, string | undefined>): Env {
	for (const k of ['PG_USER', 'PG_DB'] as const) {
		if (!crudo[k]) throw new Error(`Entorno inválido: ${k} es requerida`);
	}
	let base;
	try {
		base = v.parse(BaseSchema, {
			PG_HOST: crudo.PG_HOST,
			PG_PORT: crudo.PG_PORT,
			PG_USER: crudo.PG_USER,
			PG_PASS: crudo.PG_PASS,
			PG_DB: crudo.PG_DB,
			BUN_MODE: crudo.BUN_MODE,
			PORT: crudo.PORT,
			FRONTEND_URL: crudo.FRONTEND_URL,
			COOKIE_SECURE: crudo.COOKIE_SECURE,
			POOL_MAX: crudo.POOL_MAX,
			LOG_LEVEL: crudo.LOG_LEVEL,
			VOZ_MODEL: crudo.VOZ_MODEL
		});
	} catch (e) {
		throw new Error(`Entorno inválido: ${e instanceof Error ? e.message : String(e)}`);
	}
	const modo = base.BUN_MODE;
	const frontend = base.FRONTEND_URL.trim();
	if (!frontend) {
		if (modo === 'prod')
			throw new Error('Entorno inválido: FRONTEND_URL es requerida en prod (no se adivina el dominio)');
	} else if (!/^https?:\/\//.test(frontend)) {
		throw new Error('Entorno inválido: FRONTEND_URL debe empezar con http:// o https://');
	}
	const finalFrontend = frontend || 'http://localhost:1420';
	const secureCrudo = (base.COOKIE_SECURE ?? '').trim().toLowerCase();
	const secure = secureCrudo === '' ? modo === 'prod' : secureCrudo === '1' || secureCrudo === 'true';
	const pass = base.PG_PASS ? `:${encodeURIComponent(base.PG_PASS)}` : '';
	return {
		PG_HOST: base.PG_HOST,
		PG_PORT: base.PG_PORT,
		PG_USER: base.PG_USER,
		PG_PASS: base.PG_PASS,
		PG_DB: base.PG_DB,
		BUN_MODE: modo,
		PORT: base.PORT,
		FRONTEND_URL: finalFrontend,
		COOKIE_SECURE: secure,
		POOL_MAX: base.POOL_MAX,
		LOG_LEVEL: base.LOG_LEVEL,
		VOZ_MODEL: base.VOZ_MODEL || undefined,
		PG_URL: `postgres://${encodeURIComponent(base.PG_USER)}${pass}@${base.PG_HOST}:${base.PG_PORT}/${base.PG_DB}`
	};
}

/** Entorno parseado una sola vez en el arranque; falla acá si falta un requerido. */
export const env: Env = parseEnv(process.env as Record<string, string | undefined>);

/** URL Postgres armada desde las partes (misma que `env.PG_URL`). */
export const PG_URL: string = env.PG_URL;
