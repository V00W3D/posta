// TYPE: Contract
// ROLE: Esquema Valibot del entorno y única fuente de configuración.
// RESPONSIBILITY: Parsear el entorno una vez y exponer la const tipada env + PG_URL.
// DEFINED: EnvSchema, parseEnv, env, PG_URL + alias SESSION_SECRET.

/**
 * Única fuente de configuración del backend.
 * `pgsql.ts` toma de acá `PG_URL` y nunca más arma la URL por su lado;
 * `DATABASE_URL` no se lee en ningún lado.
 */
import * as v from 'valibot';

/** Entero de entorno con default: string → Number → chequeo integer. */
const entero = (def: string) =>
	v.optional(
		v.pipe(
			v.string(),
			v.transform(Number),
			v.integer('debe ser un entero')
		),
		def
	);

const BaseSchema = v.object({
	PG_HOST: v.optional(v.string(), '127.0.0.1'),
	PG_PORT: entero('5432'),
	/** Con PG_URL puesta, las partes sueltas no hacen falta. */
	PG_USER: v.optional(v.string(), ''),
	PG_PASS: v.optional(v.string(), ''),
	PG_DB: v.optional(v.string(), ''),
	BUN_MODE: v.optional(v.picklist(['dev', 'prod']), 'dev'),
	PORT: entero('8081'),
	FRONTEND_URL: v.optional(v.string(), ''),
	/** Carpeta del build del frontend para servirlo desde este mismo servicio. */
	WEB_DIR: v.optional(v.string(), ''),
	COOKIE_SECURE: v.optional(v.string(), ''),
	POOL_MAX: entero('5'),
	LOG_LEVEL: v.optional(v.string(), 'info'),
	TOKEN_SECRET: v.optional(v.string(), 'posta-dev-secret'),
	SESSION_SECRET: v.optional(v.string(), ''),
	METRICS_TOKEN: v.optional(v.string(), ''),
	VAPID_PUBLIC: v.optional(v.string(), ''),
	VAPID_PRIVATE: v.optional(v.string(), ''),
	VAPID_SUBJECT: v.optional(v.string(), ''),
	MEDIOS_DIR: v.optional(v.string(), './uploads/media'),
	/** URL completa (Neon y otros gestionados la dan hecha, con sslmode). */
	PG_URL: v.optional(v.string(), ''),
	/** Clave de la API de Brevo: correo por HTTPS cuando el host bloquea SMTP. */
	BREVO_CLAVE: v.optional(v.string(), ''),
});

/** Entorno validado del backend (puertos, PG, cookies, CORS, secretos). */
export type Env = {
	PG_HOST: string;
	PG_PORT: number;
	PG_USER: string;
	PG_PASS: string;
	PG_DB: string;
	BUN_MODE: 'dev' | 'prod';
	PORT: number;
	FRONTEND_URL: string;
	WEB_DIR: string;
	COOKIE_SECURE: boolean;
	POOL_MAX: number;
	LOG_LEVEL: string;
	/** Secreto del HMAC de los códigos de 6 dígitos (FUND-01). En prod va por entorno. */
	TOKEN_SECRET: string;
	/** Secreto de GET /metricas (header X-Metrics-Token); vacío = solo loopback. */
	METRICS_TOKEN: string;
	/** Clave pública VAPID (base64url); vacía = push apagado. */
	VAPID_PUBLIC: string;
	/** Clave privada VAPID (base64url); vacía = push apagado. */
	VAPID_PRIVATE: string;
	/** Contacto VAPID (mailto:); vacío = push apagado. */
	VAPID_SUBJECT: string;
	/** Directorio de medios en disco (D4: antes se leía directo en media/common). */
	MEDIOS_DIR: string;
	/** postgres://user:***@host:port/db con el password encodeado. */
	PG_URL: string;
	/** Clave de la API de Brevo (correo por HTTPS); vacía = canal apagado. */
	BREVO_CLAVE: string;
};

/** Detalle con nombre de campo: `PG_USER: ...` en vez del genérico de Valibot. */
const detalleValibot = (e: unknown): string => {
	const issues = (e as { issues?: Array<{ message?: string; path?: Array<{ key?: unknown }> }> })
		?.issues;
	if (issues?.length) {
		return issues
			.map((i) => {
				const campo = (i.path ?? [])
					.map((p) => String(p.key ?? ''))
					.filter(Boolean)
					.join('.');
				return campo ? `${campo}: ${i.message ?? 'inválido'}` : (i.message ?? 'inválido');
			})
			.join('; ');
	}
	return e instanceof Error ? e.message : String(e);
}

/** Parsea un entorno crudo (puro: sin DB, testeable). Falla con mensaje claro si falta un requerido. */
export const parseEnv = (raw: Record<string, string | undefined>): Env => {
	let base;
	try {
		base = v.parse(BaseSchema, {
			PG_HOST: raw.PG_HOST,
			PG_PORT: raw.PG_PORT,
			PG_USER: raw.PG_USER,
			PG_PASS: raw.PG_PASS,
			PG_DB: raw.PG_DB,
			BUN_MODE: raw.BUN_MODE,
			PORT: raw.PORT,
			FRONTEND_URL: raw.FRONTEND_URL,
			COOKIE_SECURE: raw.COOKIE_SECURE,
			POOL_MAX: raw.POOL_MAX,
			LOG_LEVEL: raw.LOG_LEVEL,
			TOKEN_SECRET: raw.TOKEN_SECRET,
			SESSION_SECRET: raw.SESSION_SECRET,
			METRICS_TOKEN: raw.METRICS_TOKEN,
			VAPID_PUBLIC: raw.VAPID_PUBLIC,
			VAPID_PRIVATE: raw.VAPID_PRIVATE,
			VAPID_SUBJECT: raw.VAPID_SUBJECT,
			MEDIOS_DIR: raw.MEDIOS_DIR,
			WEB_DIR: raw.WEB_DIR,
			PG_URL: raw.PG_URL,
			BREVO_CLAVE: raw.BREVO_CLAVE
		});
	} catch (e) {
		throw new Error(`Entorno inválido: ${detalleValibot(e)}`);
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
	const rawSecret = ((raw.SESSION_SECRET ?? '') !== '' ? raw.SESSION_SECRET : raw.TOKEN_SECRET) ?? '';
	const secretoCrudoLimpio = rawSecret.trim();
	if (modo === 'prod' && secretoCrudoLimpio.length < 32)
		throw new Error(
			'Entorno inválido: SESSION_SECRET/TOKEN_SECRET es requerido en prod con 32+ caracteres (sin secreto no arranca)'
		);
	const secureCrudo = (base.COOKIE_SECURE ?? '').trim().toLowerCase();
	const secure = secureCrudo === '' ? modo === 'prod' : secureCrudo === '1' || secureCrudo === 'true';
	const pass = base.PG_PASS ? `:${encodeURIComponent(base.PG_PASS)}` : '';
	// Un host gestionado (Neon, etc.) entrega la URL hecha, con SSL y usuario
	// propios: si viene, manda sobre las partes sueltas.
	const urlExplicita = ((base.PG_URL ?? '').trim() || (raw.DATABASE_URL ?? '').trim()).trim();
	if (urlExplicita && !/^postgres(ql)?:\/\//.test(urlExplicita))
		throw new Error('Entorno inválido: PG_URL debe empezar con postgres:// o postgresql://');
	if (!urlExplicita && (!base.PG_USER || !base.PG_DB))
		throw new Error('Entorno inválido: falta PG_URL o, en su lugar, PG_USER y PG_DB');
	return {
		WEB_DIR: (base.WEB_DIR ?? '').trim(),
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
		TOKEN_SECRET: secretoCrudoLimpio || (base.TOKEN_SECRET ?? 'posta-dev-secret'),
		METRICS_TOKEN: (raw.METRICS_TOKEN ?? '').trim(),
		VAPID_PUBLIC: (raw.VAPID_PUBLIC ?? '').trim(),
		VAPID_PRIVATE: (raw.VAPID_PRIVATE ?? '').trim(),
		VAPID_SUBJECT: (raw.VAPID_SUBJECT ?? '').trim(),
		MEDIOS_DIR: (base.MEDIOS_DIR ?? './uploads/media').trim() || './uploads/media',
		PG_URL: urlExplicita || `postgres://${encodeURIComponent(base.PG_USER)}${pass}@${base.PG_HOST}:${base.PG_PORT}/${base.PG_DB}`,
		BREVO_CLAVE: (base.BREVO_CLAVE ?? '').trim()
	};
}

/** Entorno parseado una sola vez en el arranque; falla acá si falta un requerido. */
export const env: Env = parseEnv(process.env as Record<string, string | undefined>);

/**
 * Gemelo loopback: `localhost` y `127.0.0.1` son la misma máquina pero
 * distinto Origin para el navegador. Si el frontend es uno, se acepta el
 * otro para no bloquear por cómo se escribió la URL (dev local).
 */
const gemeloLoopback = (url: string): string[] => {
	const m = /^(https?):\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.exec(url);
	if (!m) return [];
	const gemelo = m[2] === 'localhost' ? '127.0.0.1' : 'localhost';
	return [`${m[1]}://${gemelo}${m[3] ?? ''}`];
};

/** Config derivada del entorno para el arranque (URLs, bind, CORS, nivel de log). */
export type Config = {
	databaseUrl: string;
	bindAddr: string;
	port: number;
	poolMax: number;
	corsOrigins: string[];
	logLevel: string;
};

/**
 * Arma la config desde el entorno parseado.
 * @returns Config lista para el arranque. @example loadConfig()
 */
export const loadConfig = (): Config => {
	// FRONTEND_URL acepta varios orígenes separados por coma: así el mismo
	// servidor atiende localhost y la IP de la red local (probar el QR desde
	// el teléfono sin desplegar nada).
	const declarados = env.FRONTEND_URL.split(',')
		.map((o) => o.trim().replace(/\/$/, ''))
		.filter(Boolean);
	const origins = declarados.flatMap((o) => [o, ...gemeloLoopback(o)]);
	// DX dev: con el default (Tauri 1420) también se acepta vite 5173 para
	// no bloquear al dev que corre `bun run dev` sin FRONTEND_URL explícito.
	if (env.BUN_MODE !== 'prod' && env.FRONTEND_URL === 'http://localhost:1420')
		origins.push('http://localhost:5173', ...gemeloLoopback('http://localhost:5173'));
	return {
		databaseUrl: env.PG_URL,
		bindAddr: `127.0.0.1:${env.PORT}`,
		port: env.PORT,
		poolMax: env.POOL_MAX,
		corsOrigins: [...new Set(origins)],
		logLevel: env.LOG_LEVEL
	};
};

/**
 * Dice si el CORS está abierto a todos.
 * @param origins Orígenes permitidos. @returns True si incluye '*'.
 */
export const isCorsOpen = (origins: string[]): boolean => origins.includes('*');

/**
 * Dice si un origen está permitido (abierto o en la lista; sin origen = true).
 * @param origins Orígenes permitidos. @param origin Origen entrante. @returns True si pasa el CORS.
 */
export const allowedOrigin = (origins: string[], origin?: string | null): boolean => {
	if (!origin) return true;
	return isCorsOpen(origins) || origins.includes(origin);
};
