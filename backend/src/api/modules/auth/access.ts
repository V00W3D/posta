// TYPE: Functional
// ROLE: Access endpoints: login, register, logout and identity.
// RESPONSIBILITY: HTTP endpoints over session services (imports middleware).
// DEFINED: login, register, logout, sessionMe.
import {checkCredentials, openSession, revokeFamily, searchRawSession} from './session.ts';
import {LEGAL_VERSION} from '../../../api/modules/legales/index.ts';
import {log} from '../../../api/telemetry.ts';
import {ACCOUNT_LIMITS} from '../../../contracts/index.ts';
import {orm} from '../../../db.ts';
import {roles, sexes, userNames, users} from '../../../schema/auth.ts';
import {nowDate} from '../../../time.ts';
import {Contract} from '../../contract.ts';
import {clearSessionCookie, enforceOrigin, ipOf, rawSessionCookie, requireSession, setSessionCookie} from '../../middleware/auth.ts';
import {limit} from '../../middleware/limits.ts';
import {defineEndpoint, type Ctx} from '../../mount.ts';
import {createChallenge} from './two-factor.ts';
import {and, eq, or, sql} from 'drizzle-orm';
import {Context} from 'hono';
import {HTTPException} from 'hono/http-exception';
import * as v from 'valibot';
import {UsernameSchema, EmailSchema, PasswordSchema, SexSchema, AccountTypeSchema} from '../../../contracts/index.ts';
import { requestVerification } from './verify.ts';

// ── login.ts:  Endpoint POST /sesiones (apertura de sesión única). ──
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
	path: '/sesiones',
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
		201: 'Sesión abierta (o desafío 2fa si hay `desafio`)',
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
 * Ready Hono app answering POST /auth/ingresar.
 * Mount it with `app.route('/', login)`.
 */
export const login = defineEndpoint(LoginContract, async (ctx, c) => runLogin(ctx, c));

// ── register.ts:  Endpoint POST /usuarios (alta con sesión abierta). ──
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
		tipo_cuenta: val.tipo_cuenta ?? 'persona'
	};
}


/**
 * Canonical signup: account creation plus an open session.
 * The cookie travels because the caller just signed up.
 * Answers 201 with Location of the created user.
 */
/** Símbolo exportado `RegisterContract`. */
export const RegisterContract = {
	path: '/usuarios',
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
 * Ready Hono app answering POST /usuarios.
 * Mount it with `app.route('/', register)`.
 */
export const register = defineEndpoint(RegisterContract, async (ctx, c) => {
	// Alta anónima y además sesión abierta con cookie.
	const body = ctx.body as unknown as Parameters<typeof registerAccount>[0];
	const norm = normalizeRegister(body);
	await registerAccount(body);
	const out = await openSession(norm.username, norm.password, c.req.header('user-agent') ?? '', ipOf(c), false);
	setSessionCookie(c, out.raw, out.persistente);
	return {
		status: 201,
		headers: { Location: `/usuarios/${norm.username}` },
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
/** Usernames reservados: alias de recurso propio (`/me`, `/grupos/:slug/miembros/me`). */
const RESERVED_USERNAMES = new Set(['me', 'actual', 'mios']);

export const registerAccount = async (input: RegisterInput): Promise<string> => {
	const norm = normalizeRegister(input);
	if (RESERVED_USERNAMES.has(norm.username.toLowerCase()))
		throw new HTTPException(400, { message: 'Datos inválidos: username: ese nombre está reservado' });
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
			throw new HTTPException(409, { message: 'El username ya existe', cause: { field: 'username', sugerencia } });
		}
		const emailClash = await t
			.select({ id: users.id })
			.from(users)
			.where(sql`lower(${users.email}) = lower(${norm.email})`)
			.limit(1);
		if (emailClash[0]) throw new HTTPException(409, { message: 'El email ya existe', cause: { field: 'email' } });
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
				tipoCuenta: norm.tipo_cuenta ?? 'persona',
				deleted: false,
				terminosVersion: LEGAL_VERSION,
				terminosAt: nowDate(),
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
	// La cuenta nace sin verificar: el correo con el enlace sale de una vez,
	// sin que nadie tenga que apretar «reenviar» para enterarse.
	void requestVerification(userId, norm.email).catch(() => undefined);
	return userId;
}

// ── session.ts:  Endpoints POST /logout + GET /auth/me (cierre e identidad de sesión). ──
/**
 * Logout: revokes the session family and clears the cookie.
 * Idempotent by behavior (missing or dead cookie still answers 200).
 */
export const LogoutContract = {
	path: '/sesiones/actual',
	method: 'DELETE',
	summary: 'Close the current session.',
	tags: ['auth'],
	idempotent: false, // replay skips Set-Cookie/clear: auth must rerun
	guards: [enforceOrigin],
	I: [],
	outcomes: { 204: 'Sesión cerrada' },
	examples: [{ title: 'salida', answers: null }]
} satisfies Contract;

/**
 * Session identity: who the cookie belongs to, without sensitive fields.
 * Without a session the guard already answered 401.
 */
export const SessionMeContract = {
	path: '/me',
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
	return { status: 204 };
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
			accountType: users.tipoCuenta,
			rol: roles.name,
			emailVerifiedAt: users.vemail,
			terminosVersion: users.terminosVersion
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
