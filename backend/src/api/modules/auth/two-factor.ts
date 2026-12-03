// TYPE: Functional
// ROLE: Segundo factor TOTP: estado, alta y desafio.
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { roles, users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, ipOf, requireSession, setSessionCookie } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { SESSION_DAYS, SESSION_HOURS } from './session.ts';
import { emit } from './session.ts';
import { makeSecret, otpauthUrl, verifyCode } from './totp.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { randomUUID } from 'node:crypto';
import * as v from 'valibot';

// ── two-factor.ts:  Segundo factor TOTP de auth (2FA-01) ──
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challenges = new Map<string, { userId: string; vence: number; intentos: number }>();
/** Intentos por desafío: un dedo torpe no debería costar volver a escribir la clave. */
const MAX_INTENTOS = 5;

/** Desafío nuevo para la cuenta (lo usa el login con TOTP activo). */
/** Desafío nuevo de un solo uso para la cuenta (vive 5 minutos en memoria). */
export const createChallenge = (userId: string): string => {
	const ahora = Date.now();
	if (challenges.size > 1000)
		for (const [id, ch] of challenges) if (ch.vence <= ahora) challenges.delete(id);
	const id = randomUUID();
	challenges.set(id, { userId, vence: ahora + CHALLENGE_TTL_MS, intentos: 0 });
	return id;
};

/**
 * Mira el desafío sin gastarlo: sólo se borra al acertar o al agotar intentos.
 * Antes se borraba en el primer intento, así que un código mal tipeado obligaba
 * a empezar el login de nuevo.
 * @param id Identificador del desafío devuelto por el login.
 * @returns El desafío vigente, o null si venció o no existe.
 */
const peekChallenge = (id: string): { userId: string; vence: number; intentos: number } | null => {
	const ch = challenges.get(id);
	if (!ch) return null;
	if (ch.vence <= Date.now()) {
		challenges.delete(id);
		return null;
	}
	return ch;
};

const codeSchema = v.pipe(v.string(), v.regex(/^\d{6}$/, 'el código debe medir 6 dígitos'));

/** Contrato GET /me/2fa: dice si el TOTP está activo. */
export const TwoFactorStatusContract = {
	path: '/me/2fa',
	method: 'GET',
	summary: 'Whether TOTP is enabled for the current user.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Estado del segundo factor' },
	examples: [{ title: 'estado', answers: { activo: false } }]
} satisfies Contract;

/** Símbolo exportado `twoFactorStatus`. */
export const twoFactorStatus = defineEndpoint(TwoFactorStatusContract, async (ctx) => {
	const rows = await orm()
		.select({ activo: users.totpActivo })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	return { activo: rows[0]?.activo ?? false };
});

/** Contrato POST /me/2fa: genera el secreto (se muestra una vez). */
export const SetupTwoFactorContract = {
	path: '/me/2fa',
	method: 'POST',
	summary: 'Start TOTP setup for the current user.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [],
	O: v.looseObject({ secreto: v.string(), url: v.string() }),
	outcomes: { 201: 'Secreto generado', 400: 'Ya está activo' },
	examples: [{ title: 'alta', answers: { secreto: 'JBSWY3DPEHPK3PXP', url: 'otpauth://totp/Posta:juan?...' } }]
} satisfies Contract;

/** Símbolo exportado `setupTwoFactor`. */
export const setupTwoFactor = defineEndpoint(SetupTwoFactorContract, async (ctx) => {
	const rows = await orm()
		.select({ totpActivo: users.totpActivo, username: users.username })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (rows[0].totpActivo)
		throw new HTTPException(400, { message: 'Datos inválidos: el segundo factor ya está activo' });
	const secret = makeSecret();
	await orm().update(users).set({ totpSecreto: secret }).where(eq(users.id, ctx.user!.userId));
	return { status: 201, body: { secreto: secret, url: otpauthUrl(secret, rows[0].username) } };
});

/** Contrato PATCH /me/2fa: prende o apaga el TOTP probando un código (idempotente). */
export const UpdateTwoFactorContract = {
	path: '/me/2fa',
	method: 'PATCH',
	summary: 'Enable or disable TOTP after proving a valid code.',
	tags: ['auth'],
	guards: [requireSession, enforceOrigin],
	I: [{ from: 'body', schema: v.object({ activo: v.boolean(), codigo: codeSchema }) }],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Segundo factor actualizado', 400: 'Código inválido o sin setup' },
	examples: [{ title: 'prender', sends: { activo: true, codigo: '123456' }, answers: { activo: true } }]
} satisfies Contract;

/** Símbolo exportado `updateTwoFactor`. */
export const updateTwoFactor = defineEndpoint(UpdateTwoFactorContract, async (ctx) => {
	const body = ctx.body as { activo: boolean; codigo: string };
	const rows = await orm()
		.select({ secreto: users.totpSecreto, activo: users.totpActivo })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (body.activo === rows[0].activo) return { activo: rows[0].activo };
	if (body.activo) {
		if (!rows[0].secreto)
			throw new HTTPException(400, { message: 'Datos inválidos: primero generá el secreto' });
		if (!verifyCode(rows[0].secreto, body.codigo)) {
			log.info(JSON.stringify({ evento: '2fa código inválido', ...{ userId: ctx.user!.userId } }));
			throw new HTTPException(400, { message: 'Datos inválidos: código incorrecto' });
		}
		await orm().update(users).set({ totpActivo: true }).where(eq(users.id, ctx.user!.userId));
		log.info(JSON.stringify({ evento: '2fa activado', ...{ userId: ctx.user!.userId } }));
		return { activo: true };
	}
	if (!rows[0].secreto || !verifyCode(rows[0].secreto, body.codigo)) {
		log.info(JSON.stringify({ evento: '2fa código inválido', ...{ userId: ctx.user!.userId } }));
		throw new HTTPException(400, { message: 'Datos inválidos: código incorrecto' });
	}
	await orm()
		.update(users)
		.set({ totpActivo: false, totpSecreto: null })
		.where(eq(users.id, ctx.user!.userId));
	log.info(JSON.stringify({ evento: '2fa desactivado', ...{ userId: ctx.user!.userId } }));
	return { activo: false };
});

/** Contrato POST /sesiones/2fa: cierra el login con desafío + código. */
export const ConfirmChallengeContract = {
	path: '/sesiones/2fa',
	method: 'POST',
	summary: 'Finish a TOTP login with the pending challenge and code.',
	tags: ['auth'],
	idempotent: false,
	guards: [enforceOrigin, limit('login')],
	I: [
		{
			from: 'body',
			schema: v.object({
				desafio: v.pipe(v.string(), v.minLength(1)),
				codigo: codeSchema,
				recordarme: v.optional(v.boolean(), false)
			})
		}
	],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: { 201: 'Sesión abierta', 400: 'Desafío vencido', 401: 'Código inválido' },
	opaque: true,
	examples: [
		{
			title: 'desafío totp',
			sends: { desafio: '3f2a...', codigo: '123456' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' }
		}
	]
} satisfies Contract;

/** Símbolo exportado `confirmChallenge`. */
export const confirmChallenge = defineEndpoint(ConfirmChallengeContract, async (ctx, c) => {
	const body = ctx.body as { desafio: string; codigo: string; recordarme?: boolean };
	const pendiente = peekChallenge(body.desafio);
	if (!pendiente) throw new HTTPException(400, { message: 'Datos inválidos: desafío vencido o usado' });
	const userId = pendiente.userId;
	const rows = await orm()
		.select({
			username: users.username,
			accountType: users.tipoCuenta,
			rol: roles.name,
			vemail: users.vemail,
			terminosVersion: users.terminosVersion,
			secreto: users.totpSecreto,
			activo: users.totpActivo
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	if (!found?.secreto || !found.activo || !verifyCode(found.secreto, body.codigo)) {
		pendiente.intentos += 1;
		const agotado = pendiente.intentos >= MAX_INTENTOS;
		if (agotado) challenges.delete(body.desafio);
		log.info(JSON.stringify({ evento: '2fa desafío fallido', ...{ userId, intentos: pendiente.intentos } }));
		throw new HTTPException(401, {
			message: agotado ? 'Demasiados intentos: volvé a ingresar tu clave' : 'Credenciales inválidas'
		});
	}
	// Acertó: el desafío se gasta y se abre la sesión.
	challenges.delete(body.desafio);
	const ua = (c.req.header('user-agent') ?? '').trim() || 'unknown';
	const remember = body.recordarme ?? false;
	const issued = await emit({
		userId,
		kind: 'session',
		ttlSecs: remember ? SESSION_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60,
		ip: ipOf(c),
		userAgent: ua,
		persistente: remember
	});
	log.info(JSON.stringify({ evento: 'sesión abierta con 2fa', ...{ userId } }));
	setSessionCookie(c, issued.raw, remember);
	return {
		user_id: userId,
		username: found.username,
		tipo_cuenta: found.accountType,
		rol: found.rol,
		email_verificado: found.vemail != null,
		terminos_aceptados: found.terminosVersion === LEGAL_VERSION,
		terminos_version: LEGAL_VERSION
	};
});
