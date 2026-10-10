// TYPE: Functional
// ROLE: Auth session: opens, registers, closes and lists sessions.
// RESPONSIBILITY: Login, register, logout, identity, session families and tokens.
// DEFINES: ver marcadores por bloque.
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { log } from '../../../api/telemetry.ts';
import { ACCOUNT_LIMITS, TokenKind as TokenKindBase } from '../../../contracts/index.ts';
import { orm, type Db } from '../../../db.ts';
import { env } from '../../../env.ts';
import { roles, sexes, tokens, userNames, users } from '../../../schema/auth.ts';
import { aliveRows, msOf, nowDate, nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, ipOf, rawSessionCookie, requireSession, setSessionCookie } from '../../middleware/auth.ts';
import { clearAsync, limit, recordAsync } from '../../middleware/limits.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import { createChallenge } from './account.ts';
import { and, eq, gt, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import * as v from 'valibot';

// ── login.ts:  Endpoints POST /login + POST /auth/login (apertura de sesión única). ──
/** Símbolo exportado `LoginInput`. */
export const LoginInput = v.object({
	identifier: v.pipe(
		v.string(),
		v.minLength(1, 'la identidad no puede estar vacía'),
		v.maxLength(ACCOUNT_LIMITS.email.max, 'la identidad no puede estar vacía')
	),
	password: v.pipe(v.string(), v.minLength(1, 'la clave no puede estar vacía')),
	recordarme: v.optional(v.boolean(), false)
});

/** Símbolo exportado `LoginInput`. */
export type LoginInput = v.InferInput<typeof LoginInput>;

/**
 * Canonical login: opens the single session and sets the cookie.
 * The body never carries a token; the session travels by cookie.
 */
export const LoginContract = {
	path: '/auth/login',
	method: 'POST',
	summary: 'Open a session as an existing user.',
	tags: ['auth'],
	idempotent: false, // replay skips Set-Cookie/clear: auth must rerun
	guards: [enforceOrigin, limit('login')],
	I: [{ from: 'body', schema: LoginInput }],
	O: v.looseObject({
		user_id: v.optional(v.string()),
		username: v.optional(v.string()),
		desafio: v.optional(v.string())
	}),
	outcomes: {
		200: 'Sesión abierta (o desafío 2fa si hay `desafio`)',
		401: 'Credenciales inválidas',
		403: 'Suspendida'
	},
	opaque: true, // el 4xx nunca dice qué credencial falló (anti-enumeración)
	examples: [
		{
			title: 'login con usuario',
			sends: { identifier: 'juan', password: 'secreta123' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' }
		}
	]
} satisfies Contract;


/**
 * Shared login: opens the session and writes the cookie on the raw context.
 * Shared login: opens the session with the lookup logic below.
 */
export const runLogin = async (ctx: Ctx, c: Context): Promise<Record<string, unknown>> => {
	const body = ctx.body as { identifier: string; password: string; recordarme?: boolean };
	// 2FA-01: con TOTP activo la clave correcta no abre sesión: emite el
	// desafío y el cliente completa con el código en /auth/2fa/desafio.
	const pre = await checkCredentials(body.identifier, body.password, ipOf(c));
	if (pre.found.totpActivo)
		return { desafio: createChallenge(pre.found.id), ...(pre.restored ? { restaurada: true } : {}) };
	const out = await openSession(
		body.identifier,
		body.password,
		c.req.header('user-agent') ?? '',
		ipOf(c),
		body.recordarme ?? false
	);
	setSessionCookie(c, out.raw, out.persistente);
	return {
		user_id: out.userId,
		username: out.username,
		tipo_cuenta: out.accountType,
		rol: out.rol,
		email_verificado: out.emailVerified,
		terminos_aceptados: out.termsAccepted,
		terminos_version: out.terminosVersion,
		...(out.restored ? { restaurada: true } : {})
	};
};

/**
 * Ready Hono app answering POST /auth/login.
 * Mount it with `app.route('/', login)`.
 */
export const login = defineEndpoint(LoginContract, async (ctx, c) => runLogin(ctx, c));

// ── register.ts:  Endpoints POST /register + POST /auth/register (alta con y sin sesión). ──
import {
	UsernameSchema,
	EmailSchema,
	PasswordSchema,
	PhoneValueSchema,
	SexSchema,
	AccountTypeSchema
} from '../../../contracts/index.ts';

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

/** Símbolo exportado `RegisterInput`. */
export const RegisterInput = v.object({
	username: UsernameSchema,
	email: EmailSchema,
	password: PasswordSchema,
	first_name: str(ACCOUNT_LIMITS.nombre.min, ACCOUNT_LIMITS.nombre.max, 'el nombre debe medir 1 a 100 caracteres'),
	middle_names: v.optional(
		v.pipe(v.array(v.string()), v.maxLength(ACCOUNT_LIMITS.segundosNames.max, 'como mucho 10 segundos names')),
		[]
	),
	last_names: v.pipe(
		v.array(v.string()),
		v.minLength(ACCOUNT_LIMITS.apellidos.min, 'de 1 a 10 apellidos'),
		v.maxLength(ACCOUNT_LIMITS.apellidos.max, 'de 1 a 10 apellidos')
	),
	phone: v.optional(PhoneValueSchema),
	sex: v.optional(SexSchema),
	// LEG-01: consentimiento obligatorio. literal true → 400 con el campo si falta o es false.
	// Decisión documentada (no ley): menores de 13 se rechazan con checkbox "tengo 13+".
	acepta_terminos: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'acepta_terminos: tenés que aceptar los términos')
	),
	mayor_13: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'mayor_13: tenés que declarar que tenés 13 años o más')
	),
	tipo_cuenta: v.optional(AccountTypeSchema, 'persona')
});

/** Símbolo exportado `RegisterInput`. */
export type RegisterInput = v.InferInput<typeof RegisterInput>;

/** Normaliza el register (recorta, email en minúsculas, listas limpias). */
export const normalizeRegister = (val: RegisterInput): RegisterInput => {
	const clean = (s: string) => s.trim();
	return {
		...val,
		username: clean(val.username),
		email: val.email.trim().toLowerCase(),
		first_name: clean(val.first_name),
		middle_names: (val.middle_names ?? []).map(clean).filter(Boolean),
		last_names: val.last_names.map(clean).filter(Boolean),
		phone: val.phone?.trim() ? val.phone.trim() : undefined,
		tipo_cuenta: val.tipo_cuenta ?? 'persona'
	};
}


/**
 * Plain account creation: no session opens, no cookie travels.
 * Idempotent by key (same key + same body replays the 201).
 */
export const RegisterContract = {
	path: '/register',
	method: 'POST',
	summary: 'Create an account without opening a session.',
	tags: ['auth'],
	guards: [enforceOrigin, limit('register')],
	I: [{ from: 'body', schema: RegisterInput }],
	O: v.looseObject({ user_id: v.string() }),
	outcomes: {
		201: 'Creada',
	},
	examples: [
		{
			title: 'alta mínima',
			sends: { username: 'juan', email: 'j@x.com' },
			answers: { user_id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Canonical signup: same account creation plus an open session.
 * The cookie travels because the caller just signed up.
 */
export const RegisterWithSessionContract = {
	path: '/auth/register',
	method: 'POST',
	summary: 'Create an account and open a session.',
	tags: ['auth'],
	guards: [enforceOrigin, limit('register')],
	I: [{ from: 'body', schema: RegisterInput }],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: {
		201: 'Creada',
	},
	examples: [
		{
			title: 'alta canónica',
			sends: { username: 'juan', email: 'j@x.com' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /register.
 * Mount it with `app.route('/', register)`.
 */
export const register = defineEndpoint(RegisterContract, async (ctx) => {
	// Sin sesión acá: el alta es anónima y no deja cookie ni token.
	const userId = await registerAccount(ctx.body as unknown as Parameters<typeof registerAccount>[0]);
	return { status: 201, body: { user_id: userId }, headers: { Location: `/admin/users/${userId}` } };
});

/**
 * Ready Hono app answering POST /auth/register.
 * Mount it with `app.route('/', registerWithSession)`.
 */
export const registerWithSession = defineEndpoint(RegisterWithSessionContract, async (ctx, c) => {
	// Misma creación que /register y además sesión abierta con cookie.
	const body = ctx.body as unknown as Parameters<typeof registerAccount>[0];
	const norm = normalizeRegister(body);
	await registerAccount(body);
	const out = await openSession(norm.username, norm.password, c.req.header('user-agent') ?? '', ipOf(c), false);
	setSessionCookie(c, out.raw, out.persistente);
	return {
		status: 201,
		body: {
			user_id: out.userId,
			username: out.username,
			tipo_cuenta: out.accountType,
			rol: out.rol,
			terminos_aceptados: out.termsAccepted,
			terminos_version: out.terminosVersion
		}
	};
});

// Alta de cuentas, antes en services/register.ts.

// 409 con el campo que choca (el envelope pone code CONFLICT; el campo viaja
// en el message, igual que el resto del backend). Se chequea username antes
// que email para un campo determinista cuando chocan ambos.
// Crea la cuenta (sin sesión); devuelve el user_id.
/** Símbolo exportado `registerAccount`. */
export const registerAccount = async (input: RegisterInput): Promise<string> => {
	const norm = normalizeRegister(input);
	if (norm.last_names.length === 0)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'last_names: de 1 a 10 apellidos'
		});
	const passHash = await Bun.password.hash(norm.password, { algorithm: 'argon2id' });
	const userId = await orm().transaction(async (t) => {
		// Unicidad case-insensitive previa (el índice uq_users_*_ci cubre la
		// carrera: el UNIQUE de la DB mapea a este mismo 409 en http.ts).
		const usernameClash = await t
			.select({ id: users.id })
			.from(users)
			.where(sql`lower(${users.username}) = lower(${norm.username})`)
			.limit(1);
		if (usernameClash[0]) {
			// AUTH-01: 409 con sugerencia de username libre (base + dígitos).
			let sugerencia = `${norm.username}${Math.floor(100 + Math.random() * 900)}`;
			for (let i = 0; i < 5; i++) {
				const libre = await t
					.select({ id: users.id })
					.from(users)
					.where(sql`lower(${users.username}) = lower(${sugerencia})`)
					.limit(1);
				if (!libre[0]) break;
				sugerencia = `${norm.username}${Math.floor(1000 + Math.random() * 9000)}`;
			}
			throw new HTTPException(409, { message: 'El username ya existe', cause: { sugerencia } });
		}
		const emailClash = await t
			.select({ id: users.id })
			.from(users)
			.where(sql`lower(${users.email}) = lower(${norm.email})`)
			.limit(1);
		if (emailClash[0]) throw new HTTPException(409, { message: 'El email ya existe' });
		const roleRows = await t
			.select({ id: roles.id })
			.from(roles)
			.where(eq(roles.name, 'user'))
			.limit(1);
		const rol = roleRows[0];
		if (!rol?.id) throw new HTTPException(500, { message: 'Error interno del servidor' });
		let sexId: string | null = null;
		const sexName = norm.sex ?? 'otro';
		const sexRows = await t
			.select({ id: sexes.id })
			.from(sexes)
			.where(eq(sexes.name, sexName))
			.limit(1);
		if (!sexRows[0]) {
			const ins = await t
				.insert(sexes)
				.values({ name: sexName })
				.onConflictDoUpdate({ target: sexes.name, set: { name: sql`EXCLUDED.name` } })
				.returning({ id: sexes.id });
			sexId = ins[0]?.id ?? null;
		} else sexId = sexRows[0].id;
		const ins = await t
			.insert(users)
			.values({
				username: norm.username,
				passHash,
				email: norm.email,
				roleId: rol.id,
				phone: norm.phone ?? null,
				accountType: norm.tipo_cuenta ?? 'persona',
				deleted: false,
				termsVersion: LEGAL_VERSION,
				termsAt: nowDate(),
				sexId
			})
			.returning({ id: users.id });
		const u = ins[0];
		if (!u) throw new HTTPException(500, { message: 'Error interno del servidor' });
		const names: Array<[string, string, number]> = [
			['first', norm.first_name, 1],
			...(norm.middle_names ?? []).map((n, i): [string, string, number] => [
				'additional',
				n,
				i + 1
			]),
			...norm.last_names.map((n, i): [string, string, number] => ['last', n, i + 1])
		];
		for (const [k, n, p] of names) {
			await t.insert(userNames).values({ userId: u.id, kind: k, name: n, position: p });
		}
		// Grupos no existen (GRUP-01): solo usuarios (comentario, sin rama).
		return u.id as string;
	});
	log.info('usuario registrado', { user_id: userId });
	return userId;
}

// ── session.ts:  Endpoints POST /logout + GET /auth/me (cierre e identidad de sesión). ──
/**
 * Logout: revokes the session family and clears the cookie.
 * Idempotent by behavior (missing or dead cookie still answers 200).
 */
export const LogoutContract = {
	path: '/logout',
	method: 'POST',
	summary: 'Close the current session.',
	tags: ['auth'],
	idempotent: false, // replay skips Set-Cookie/clear: auth must rerun
	guards: [enforceOrigin],
	I: [],
	O: v.looseObject({ revoked: v.boolean() }),
	outcomes: { 200: 'Sesión cerrada' },
	examples: [{ title: 'salida', answers: { revoked: true } }]
} satisfies Contract;

/**
 * Session identity: who the cookie belongs to, without sensitive fields.
 * Without a session the guard already answered 401.
 */
export const SessionMeContract = {
	path: '/auth/me',
	method: 'GET',
	summary: 'Read the current session identity.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: { 200: 'Identidad' },
	examples: [
		{
			title: 'identidad',
			answers: { user_id: '0f3b2a1e-...', username: 'juan' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /logout.
 * Mount it with `app.route('/', logout)`.
 */
export const logout = defineEndpoint(LogoutContract, async (_ctx, c) => {
	// Sin cookie o con sesión muerta igual se responde 200: el cierre no falla.
	const raw = rawSessionCookie(c);
	if (raw) {
		try {
			const row = await searchRawSession(raw);
			if (row.familyId) await revokeFamily(row.familyId);
			log.info(JSON.stringify({ evento: 'sesión cerrada', userId: row.userId, ip: ipOf(c) }));
		} catch {
			// Idempotente: cookie ausente, vencida o revocada igual sale con 200.
		}
	}
	clearSessionCookie(c);
	return { revoked: true };
});

/**
 * Ready Hono app answering GET /auth/me.
 * Mount it with `app.route('/', sessionMe)`.
 */
export const sessionMe = defineEndpoint(SessionMeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({
			userId: users.id,
			username: users.username,
			accountType: users.accountType,
			rol: roles.name,
			emailVerifiedAt: users.vemail,
			terminosVersion: users.termsVersion
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, ctx.user.userId), eq(users.deleted, false)))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return {
		user_id: row.userId,
		username: row.username,
		tipo_cuenta: row.accountType,
		rol: row.rol,
		email_verificado: row.emailVerifiedAt != null,
		terminos_aceptados: row.terminosVersion === LEGAL_VERSION,
		terminos_version: LEGAL_VERSION
	};
});

// ── session-svc.ts:  Sesiones de auth (lista, revoca, abre). ──
/** Símbolo exportado `SESSION_HOURS`. */
export const SESSION_HOURS = 24;
/** Símbolo exportado `SESSION_DAYS`. */
export const SESSION_DAYS = 30;

// Sesiones activas por familia: listar y revocar.

// WIRE: las claves de SesionActiva viajan tal cual al JSON de GET /me/sesiones.
/** Símbolo exportado `ActiveSession`. */
export type ActiveSession = {
	family_id: string;
	dispositivo: string;
	navegador: string;
	sistema: string;
	ip: string | null;
	last_seen_at: string;
	actual: boolean;
	creada_at: string;
}

// user_agent → navegador/SO aproximados (substring, sin dependencia nueva).
const parseAgent = (ua: string | null): { navegador: string; sistema: string } => {
	const s = ua ?? '';
	let navegador = 'Desconocido';
	if (/edg/i.test(s)) navegador = 'Edge';
	else if (/opr|opera/i.test(s)) navegador = 'Opera';
	else if (/chrome/i.test(s)) navegador = 'Chrome';
	else if (/firefox/i.test(s)) navegador = 'Firefox';
	else if (/safari/i.test(s)) navegador = 'Safari';
	else if (/curl/i.test(s)) navegador = 'curl';
	let sistema = 'Desconocido';
	if (/android/i.test(s)) sistema = 'Android';
	else if (/iphone|ipad|ios/i.test(s)) sistema = 'iOS';
	else if (/windows/i.test(s)) sistema = 'Windows';
	else if (/mac os|macintosh/i.test(s)) sistema = 'macOS';
	else if (/linux/i.test(s)) sistema = 'Linux';
	return { navegador, sistema };
}

// IP aproximada: nunca se expone completa (AUTH-12 El sistema 1). IPv4
// conserva /24, IPv6 los primeros 4 groups, resto enmascarado; si no
// parsea, devuelve null en vez de la original.
// Propósito: dar zona aproximada sin permitir identificar el origen exacto.
/** Símbolo exportado `approximateIp`. */
export const approximateIp = (ip: string | null): string | null => {
	if (!ip) return null;
	if (ip.includes('.')) {
		const p = ip.split('.');
		if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x))) return null;
		return `${p[0]}.${p[1]}.${p[2]}.0`;
	}
	if (ip.includes(':')) return `${ip.split(':').slice(0, 4).join(':')}::`;
	return null;
}

// Familias session vigentes del usuario (no revocadas, no usadas, no vencidas),
// una fila por family_id con el token más reciente (ip/UA/último uso).
/** Símbolo exportado `listSessions`. */
export const listSessions = async (userId: string, currentFamily: string | null): Promise<ActiveSession[]> => {
	const rows = await orm()
		.select()
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, 'session'),
				isNull(tokens.revokedAt),
				isNull(tokens.usedAt),
				sql`${tokens.expiresAt} > now()`
			)
		);
	const alive = aliveRows(rows, { expiresOf: (r) => msOf(r.expiresAt), latestOf: (r) => msOf(r.lastSeenAt!), extra: (r) => Boolean(r.familyId) });
	const byFamily = new Map<string, (typeof alive)[number]>();
	for (const r of alive) if (!byFamily.has(r.familyId!)) byFamily.set(r.familyId!, r);
	return [...byFamily.values()].map((r) => {
		const { navegador, sistema } = parseAgent(r.userAgent);
		return {
			family_id: r.familyId!,
			dispositivo: sistema,
			navegador,
			sistema,
			ip: approximateIp(r.ip ?? null),
			last_seen_at: new Date(r.lastSeenAt!).toISOString(),
			actual: r.familyId === currentFamily,
			creada_at: new Date(r.createdAt!).toISOString()
		};
	});
}

// Dueño de una familia (user_id del token session vigente), o null si no existe.
// Propósito: el DELETE puntual distingue ajeno (404) de propio sin oráculo.
/** Símbolo exportado `familyOf`. */
export const familyOf = async (familyId: string): Promise<string | null> => {
	const rows = await orm()
		.select({ userId: tokens.userId })
		.from(tokens)
		.where(
			and(
				eq(tokens.familyId, familyId),
				eq(tokens.kind, 'session'),
				isNull(tokens.revokedAt),
				isNull(tokens.usedAt),
				sql`${tokens.expiresAt} > now()`
			)
		)
		.limit(1);
	return rows[0]?.userId ?? null;
}

// Revoca una familia solo si es del usuario; ajena o inexistente es 404.
/** Símbolo exportado `revokeOtherFamily`. */
export const revokeOtherFamily = async (familyId: string, userId: string): Promise<void> => {
	const owner = await familyOf(familyId);
	if (!owner || owner !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	await revokeFamily(familyId);
}

// Revoca todas las familias del usuario menos la actual; devuelve cuántas cerró.
/** Símbolo exportado `revokeAllExcept`. */
export const revokeAllExcept = async (userId: string, currentFamily: string | null): Promise<number> => {
	const conds = [
		eq(tokens.userId, userId),
		eq(tokens.kind, 'session'),
		isNull(tokens.revokedAt),
		isNull(tokens.usedAt),
		sql`${tokens.expiresAt} > now()`
	];
	const rows = await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(
			currentFamily
				? and(...conds, ne(tokens.familyId, currentFamily))
				: and(...conds)
		)
		.returning({ familyId: tokens.familyId });
	return new Set(rows.map((f) => f.familyId)).size;
}

// Apertura de sesión única: verifica clave y emite el token session.

// Hash dummy precomputado (Argon2id válido) para logins de cuentas
// inexistentes: iguala el timing sin tocar la DB.
const DUMMY_HASH =
	'$argon2id$v=19$m=19456,t=2,p=1$cG9zdGEtZHVtbXktc2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

// Verifica clave contra hash; cualquier fallo responde false.
const verifyPassword = async (plain: string, hash: string): Promise<boolean> => {
	try {
		return await Bun.password.verify(plain, hash);
	} catch {
		return false;
	}
}

// Verifica contra el dummy cuando la cuenta no existe (anti-enumeración).
const verifyDummy = async (plain: string): Promise<boolean> => {
	return verifyPassword(plain, DUMMY_HASH);
}

// Abre sesión única; con recordarme dura 30 días y la cookie es persistente,
// sin él dura 24 horas y la cookie muere al cerrar el navegador.
// AUTH-12: si la cuenta tiene baja voluntaria vigente (<30d), la restaura
// (deleted=false) y avisa con restaurada=true.
// Baja de admin o plazo vencido: 401 genérico, sin restaurar ni revelar nada.
// NOTA: pasado el plazo la purga la haría el job de INFRA-02 (inexistente:
// solo comentario, acá no se borra nada).
// MOD-02: suspendido con clave correcta recibe 403 {code:'suspendida',hasta}
// con el motivo; con clave incorrecta ya salió 401 arriba (sin oráculo).
// 2FA-01: credenciales verificadas sin abrir sesión (el login con TOTP
// activo emite el desafío primero y la sesión recién al confirmar el código).
/** Símbolo exportado `VerifiedAccount`. */
export type VerifiedAccount = {
	id: string;
	username: string;
	accountType: string;
	rol: string;
	vemail: string | null;
	terminosVersion: string | null;
	totpSecreto: string | null;
	totpActivo: boolean;
};

/**
 * Verifica identidad + clave con timing y cupos del login (restaura baja vigente).
 * @throws HTTPException 401/429/403 con las mismas respuestas del login.
 */
export const checkCredentials = async (
	identifier: string,
	password: string,
	ip: string
): Promise<{ found: VerifiedAccount; restored: boolean }> => {
	const lookup = identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.trim();
	const rows = await orm()
		.select({ id: users.id, passHash: users.passHash, username: users.username, accountType: users.accountType, rol: roles.name, vemail: users.vemail, deleted: users.deleted, deletedAt: users.deletedAt, bajaMotivo: users.deactivationReason, terminosVersion: users.termsVersion, suspendidoHasta: users.suspendedUntil, suspensionMotivo: users.suspensionReason, totpSecreto: users.totpSecreto, totpActivo: users.totpActivo })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(
			or(sql`lower(${users.username}) = ${lookup.toLowerCase()}`, sql`lower(${users.email}) = ${lookup.toLowerCase()}`)
		)
		.limit(1);
	const found = rows[0];
	if (!found) {
		await verifyDummy(password);
		const a = await recordAsync('login', `id:${lookup}`);
		const wait = a ?? (await recordAsync('login', `ip:${ip}`));
		if (wait != null)
			throw new HTTPException(429, {
				message: 'Cupo agotado',
				cause: { retryAfterSecs: wait }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (!(await verifyPassword(password, found.passHash))) {
		const b = await recordAsync('login', `id:${lookup}`);
		const wait = b ?? (await recordAsync('login', `ip:${ip}`));
		if (wait != null)
			throw new HTTPException(429, {
				message: 'Cupo agotado',
				cause: { retryAfterSecs: wait }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	await clearAsync('login', `id:${lookup}`);
	await clearAsync('login', `ip:${ip}`);
	if (found.suspendidoHasta) {
		const hasta = msOf(found.suspendidoHasta);
		if (!Number.isNaN(hasta) && hasta > nowMs()) {
			const h = new Date(hasta).toISOString();
			log.info(JSON.stringify({ evento: 'login suspendido', ...{ userId: found.id, ip } }));
			throw new HTTPException(403, {
				message: 'Cuenta suspendida',
				cause: { code: 'suspendida', hasta: h, motivo: found.suspensionMotivo ?? null }
			});
		}
	}
	let restored = false;
	if (found.deleted) {
		const withinWindow = found.deletedAt != null && nowMs() - msOf(found.deletedAt) < 30 * 24 * 60 * 60 * 1000;
		if (found.bajaMotivo !== 'voluntaria' || !withinWindow) {
			log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
			throw new HTTPException(401, { message: 'Credenciales inválidas' });
		}
		await orm().transaction(async (t) => {
			await t
				.update(users)
				.set({ deleted: false, deletedAt: null, deactivationReason: null })
				.where(and(eq(users.id, found.id), eq(users.deleted, true)));
		});
		restored = true;
		log.info(JSON.stringify({ evento: 'cuenta restaurada tras baja voluntaria', ...{ userId: found.id, ip } }));
	}
	return {
		found: {
			id: found.id,
			username: found.username,
			accountType: found.accountType,
			rol: found.rol,
			vemail: found.vemail,
			terminosVersion: found.terminosVersion,
			totpSecreto: found.totpSecreto,
			totpActivo: found.totpActivo
		},
		restored
	};
};

// Abre sesión única; con recordarme dura 30 días y la cookie es persistente,
// sin él dura 24 horas y la cookie muere al cerrar el navegador.
// AUTH-12 / MOD-02: ver checkCredentials (misma verificación y restauración).
/** Símbolo exportado `openSession`. */
export const openSession = async (
	identifier: string,
	password: string,
	userAgent: string,
	ip: string,
	remember = false
): Promise<{ raw: string; userId: string; username: string; accountType: string; rol: string; persistente: boolean; restored: boolean; termsAccepted: boolean; terminosVersion: string; emailVerified: boolean }> => {
	const { found, restored } = await checkCredentials(identifier, password, ip);
	const ua = (userAgent ?? '').trim() || 'unknown';
	const issued = await emit({
		userId: found.id,
		kind: 'session',
		ttlSecs: remember ? SESSION_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60,
		ip,
		userAgent: ua,
		persistente: remember
	});
	log.info(JSON.stringify({ evento: 'sesión abierta', ...{ userId: found.id, ip } }));
	const termsAccepted = found.terminosVersion === LEGAL_VERSION;
	return { raw: issued.raw, userId: found.id, username: found.username, accountType: found.accountType, rol: found.rol, persistente: remember, restored, termsAccepted, terminosVersion: LEGAL_VERSION, emailVerified: found.vemail != null };
}

// ── tokens.ts:  Tokens de auth (emisión, búsqueda, consumo, rotación). ──
/** Símbolo exportado `TokenKind`. */
export type TokenKind =
	| TokenKindBase
	| 'email_change'
	| 'phone_change'
	| 'datos_export';

// Kinds de un solo uso: emitir uno nuevo invalida los vigentes del mismo (user, kind).
/** Símbolo exportado `SINGLE_USE`. */
export const SINGLE_USE: ReadonlySet<TokenKind> = new Set([
	'email_verify',
	'phone_verify',
	'recovery',
	'email_change',
	'phone_change'
]);

// Fallos tolerados antes de bloquear un código de 6 dígitos.
/** Símbolo exportado `MAX_CODE_ATTEMPTS`. Intentos de código POR TOKEN (revoca el token; F2: no es el cupo `recovery` de limits, que frena spam por ip). */
export const MAX_CODE_ATTEMPTS = 5;

// AUTH-05: rotación tras 15 min de vida, gracia de 30 s para el token viejo
// (pestañas en paralelo), last_seen_at máx 1/min.
/** Símbolo exportado `ROTATION_SECS`. */
export const ROTATION_SECS = 15 * 60;
/** Símbolo exportado `GRACE_SECS`. */
export const GRACE_SECS = 30;
/** Símbolo exportado `SEEN_MS`. */
export const SEEN_MS = 60_000;

// Error único para inexistente, vencido, usado o revocado (sin oráculo).
const invalid = (): HTTPException => {
	return new HTTPException(401, { message: 'Credenciales inválidas' });
}

// Compara huellas en tiempo constante, sin cortocircuito.
const ctEq = (a: string, b: string): boolean => {
	const x = Buffer.from(a, 'utf8');
	const y = Buffer.from(b, 'utf8');
	if (x.length !== y.length) return false;
	return timingSafeEqual(x, y);
}

// Huella SHA-256 para tokens largos (32 bytes aleatorios en base64url).
const hashLong = (raw: string): string => {
	return createHash('sha256').update(raw, 'utf8').digest('hex');
}

// Huella HMAC-SHA256(secreto, user_id|kind|código) para códigos de 6 dígitos:
// incluye user_id y kind para que dos usuarios con el mismo código no choquen
// contra el índice único de token_hash.
const hashCode = (userId: string, kind: TokenKind, code: string): string => {
	return createHmac('sha256', env.TOKEN_SECRET)
		.update(`${userId}|${kind}|${code.trim()}`, 'utf8')
		.digest('hex');
}

/** Símbolo exportado `EmitDto`. */
export type EmitDto = {
	userId: string;
	kind: TokenKind;
	/** Vida útil en segundos. */
	ttlSecs: number;
	payload?: string | null;
	ip?: string | null;
	userAgent?: string | null;
	persistente?: boolean;
	familyId?: string | null;
	/** Si se pasa, se emite un código de 6 dígitos en vez de un token largo. */
	code?: string | null;
}

/** Símbolo exportado `EmittedToken`. */
export type EmittedToken = {
	id: string;
	/** Valor en claro: se devuelve una sola vez, jamás se guarda ni se loguea. */
	raw: string;
	familyId: string | null;
}

// Emite un token de cualquier kind; en kinds de un solo uso invalida los vigentes
// del mismo (user, kind). Devuelve el crudo una sola vez.
/** Símbolo exportado `emit`. */
export const emit = async (dto: EmitDto): Promise<EmittedToken> => {
	const ahora = sql`now()`;
	if (SINGLE_USE.has(dto.kind)) {
		await orm()
			.update(tokens)
			.set({ revokedAt: ahora })
			.where(
				and(
					eq(tokens.userId, dto.userId),
					eq(tokens.kind, dto.kind),
					isNull(tokens.revokedAt),
					isNull(tokens.usedAt)
				)
			);
	}
	const isCode = dto.code != null;
	const raw = isCode
		? dto.code!.trim()
		: randomBytes(32).toString('base64url');
	const digest = isCode
		? hashCode(dto.userId, dto.kind, raw)
		: hashLong(raw);
	const familyId =
		dto.kind === 'session' ? (dto.familyId ?? randomUUID()) : (dto.familyId ?? null);
	const rows = await orm()
		.insert(tokens)
		.values({
			userId: dto.userId,
			kind: dto.kind,
			tokenHash: digest,
			familyId,
			persistente: dto.persistente ?? false,
			payload: dto.payload ?? null,
			ip: dto.ip ?? null,
			userAgent: dto.userAgent ?? null,
			expiresAt: sql`now() + (${dto.ttlSecs} * INTERVAL '1 second')`
		} as never)
		.returning({ id: tokens.id });
	return { id: rows[0]!.id, raw, familyId };
}

/** Símbolo exportado `TokenRow`. */
export type TokenRow = typeof tokens.$inferSelect;

// Busca un token largo por su valor en claro (se hashea internamente) y verifica
// vigencia: inexistente, vencido, usado o revocado dan el mismo 401.
/** Símbolo exportado `searchLong`. */
export const searchLong = async (raw: string): Promise<TokenRow> => {
	const digest = hashLong(raw.trim());
	const rows = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, digest))
		.limit(1);
	const row = rows[0];
	if (!row || !ctEq(row.tokenHash, digest) || !isValid(row)) throw invalid();
	return row;
}

// Busca un código de 6 dígitos por (user_id, kind) y lo compara en tiempo
// constante. Cada fallo suma un intento; al 5to el código queda bloqueado (429).
// Inexistente, vencido, usado, revocado o bloqueado dan el mismo error que un
// código erróneo, salvo el bloqueo que es 429.
/** Símbolo exportado `searchCode`. */
export const searchCode = async (
	userId: string,
	kind: TokenKind,
	code: string
): Promise<TokenRow> => {
	const rows = await orm()
		.select()
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, kind),
				isNull(tokens.usedAt),
				isNull(tokens.revokedAt),
				gt(tokens.expiresAt, sql`now()`)
			)
		)
		.limit(1);
	const row = rows[0];
	const digest = hashCode(userId, kind, code);
	if (!row || !ctEq(row.tokenHash, digest)) {
		if (row) {
			const attempts = (row.attempts ?? 0) + 1;
			if (attempts >= MAX_CODE_ATTEMPTS) {
				await orm()
					.update(tokens)
					.set({ attempts, revokedAt: sql`now()` })
					.where(eq(tokens.id, row.id));
				throw new HTTPException(429, { message: 'Cupo agotado' });
			}
			await orm().update(tokens).set({ attempts }).where(eq(tokens.id, row.id));
		}
		throw invalid();
	}
	return row;
}

// Vigencia en memoria (reloj inyectable, para no depender del reloj de la
// DB en tests): sin revocar, sin usar y sin vencer.
const isValid = (row: TokenRow): boolean => {
	if (row.revokedAt != null || row.usedAt != null) return false;
	return msOf(row.expiresAt) > nowMs();
}

// Consume un token de un solo uso (marca used_at); el segundo uso falla con 401.
/** Símbolo exportado `consume`. */
export const consume = async (id: string): Promise<void> => {
	const rows = await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.usedAt)))
		.returning({ id: tokens.id });
	if (!rows[0]) throw invalid();
}

// Revoca una familia entera (cadena de rotación de una sesión).
/** Símbolo exportado `revokeFamily`. */
export const revokeFamily = async (familyId: string): Promise<void> => {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.revokedAt)));
}

// Revoca todos los tokens de un usuario, opcionalmente de un solo kind.
/** Símbolo exportado `revokeUser`. */
export const revokeUser = async (userId: string, kind?: TokenKind): Promise<void> => {
	const conds = [eq(tokens.userId, userId), isNull(tokens.revokedAt)];
	if (kind) conds.push(eq(tokens.kind, kind));
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(...conds));
}

// Limpia tokens vencidos (la llama un job); devuelve cuántos borró.
/** Símbolo exportado `cleanTokens`. */
export const cleanTokens = async (d?: Db): Promise<number> => {
	const rows = await (d ?? orm())
		.delete(tokens)
		.where(lt(tokens.expiresAt, sql`now()`))
		.returning({ id: tokens.id });
	return rows.length;
}

// Refresca last_seen_at como máximo una vez por minuto (sesiones).
/** Símbolo exportado `markSeen`. */
export const markSeen = async (id: string, seen: Date | null): Promise<void> => {
	if (seen && nowMs() - msOf(seen) < SEEN_MS) return;
	await orm().update(tokens).set({ lastSeenAt: sql`now()` }).where(eq(tokens.id, id));
}

// Busca una sesión por su crudo sin exigir vigencia: devuelve la fila aunque
// esté usada (para gracia/robo). Inexistente da el mismo 401 sin oráculo.
/** Símbolo exportado `searchRawSession`. */
export const searchRawSession = async (raw: string): Promise<TokenRow> => {
	const digest = hashLong(raw.trim());
	const rows = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, digest))
		.limit(1);
	const row = rows[0];
	if (!row || !ctEq(row.tokenHash, digest)) throw invalid();
	return row;
}

// Token vigente más nuevo de una familia (el reemplazo tras rotar).
/** Símbolo exportado `validInFamily`. */
export const validInFamily = async (familyId: string): Promise<TokenRow | null> => {
	const rows = await orm()
		.select()
		.from(tokens)
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.usedAt), isNull(tokens.revokedAt)))
		.limit(10);
	const alive = aliveRows(rows, { expiresOf: (r) => msOf(r.expiresAt), latestOf: (r) => msOf(r.createdAt!) });
	return alive[0] ?? null;
}

// Rota una sesión: emite un token nuevo de la misma familia y marca el viejo
// con used_at (gracia de 30 s para pestañas en paralelo). Devuelve el crudo nuevo.
/** Símbolo exportado `rotateSession`. */
export const rotateSession = async (row: TokenRow, ttlSecs: number): Promise<EmittedToken> => {
	const issued = await emit({
		userId: row.userId,
		kind: 'session',
		ttlSecs,
		ip: row.ip,
		userAgent: row.userAgent,
		persistente: row.persistent ?? false,
		familyId: row.familyId
	});
	await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, row.id), isNull(tokens.usedAt)));
	return issued;
}

// Códigos de un solo uso: generar el código de 6 dígitos y enmascarar destinos.
/** Símbolo exportado `code6`. */
export const code6 = (): string => {
	return String(randomInt(100000, 1000000));
}

/** Símbolo exportado `mask`. */
export const mask = (target: string): string => {
	const at = target.indexOf('@');
	if (at >= 0) return `${target[0] ?? ''}***@${target.slice(at + 1)}`;
	return target.length <= 4 ? '***' : `***${target.slice(-4)}`;
}
