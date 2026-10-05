// TYPE: Functional
// ROLE: Endpoints POST /register + POST /auth/register (alta con y sin sesión).
// RESPONSIBILITY: Declarar ambos contratos y crear la cuenta con la lógica de
// alta en este archivo, abriendo sesión solo en la variante canónica.
// MAIN OPERATION: register (+ registerWithSession) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { roles, sexes, userNames, users } from '../../../schema.ts';
import { enforceOrigin, setSessionCookie, ipOf } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { openSession } from './common.ts';
import { assignIsland, assignPlot } from '../world/common.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
// Contrato del alta (validación + normalización), antes en contracts/register.ts.
// Las reglas de cuenta (username, email, clave, teléfono, sexo, tipo) viven en
// posta-shared (FUND-02): misma regla, mismo mensaje, mismo campo que el frontend (backend/src/contracts).

import {
	UsernameSchema,
	EmailSchema,
	PasswordSchema,
	PhoneValueSchema,
	SexSchema,
	AccountTypeSchema,
	ACCOUNT_LIMITS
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
	idempotent: true,
	I: [{ from: 'body', schema: RegisterInput }],
	O: v.looseObject({ user_id: v.string() }),
	outcomes: {
		201: 'Creada',
		400: 'Datos inválidos',
		409: 'Duplicada',
		422: 'Idempotency-Key reusada con otro contenido',
		429: 'Demasiados intentos'
	},
	examples: [
		{
			title: 'alta mínima',
			sends: { username: 'juan', email: 'j@x.com' },
			answers: { user_id: '0f3b2a1e-...' },
			code: 201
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
		400: 'Datos inválidos',
		409: 'Duplicada',
		429: 'Demasiados intentos'
	},
	examples: [
		{
			title: 'alta canónica',
			sends: { username: 'juan', email: 'j@x.com' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' },
			code: 201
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
// NOTA MAPA-01: la parcela se asigna en esta misma transacción (primera
// celda libre con bloqueo; ver world/plots.ts).

// Crea la cuenta (sin sesión) y su parcela; devuelve el user_id.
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
				termsAt: new Date(),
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
		await assignPlot(t, u.id);
		// ISLA-01 paso 1 (doble escritura aditiva): además de la parcela, la isla.
		await assignIsland(t, u.id, 'users');
		return u.id as string;
	});
	log.info('usuario registrado', { user_id: userId });
	return userId;
}
