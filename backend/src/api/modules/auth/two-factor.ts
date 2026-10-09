// TYPE: Functional
// ROLE: Segundo factor TOTP de auth (2FA-01)
// RESPONSIBILITY: Alta/baja del TOTP por usuario + desafío del login cuando
// el factor está activo. El secreto viaja una sola vez (setup); el login con
// TOTP activo responde {desafio} y la sesión se abre en confirmar-desafío.
// MAIN OPERATION: setupTwoFactor, enableTwoFactor, disableTwoFactor, confirmChallenge.

import * as v from 'valibot';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { randomUUID } from 'node:crypto';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { users, roles } from '../../../schema/auth.ts';
import { enforceOrigin, ipOf, requireSession, setSessionCookie } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { log } from '../../../api/telemetry.ts';
import { emit } from './tokens.ts';
import { SESSION_DAYS, SESSION_HOURS, checkCredentials } from './session-svc.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { makeSecret, otpauthUrl, verifyCode } from './totp.ts';

// Desafíos pendientes: id → cuenta, de un solo uso, 5 minutos de vida.
// En memoria como los cupos de counters.ts; ante reinicio el login repite
// el paso 1 y obtiene otro (no hay estado que rescatar).
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challenges = new Map<string, { userId: string; vence: number }>();

/** Desafío nuevo para la cuenta (lo usa el login con TOTP activo). */
/** Desafío nuevo de un solo uso para la cuenta (vive 5 minutos en memoria). */
export const createChallenge = (userId: string): string => {
	const ahora = Date.now();
	if (challenges.size > 1000)
		for (const [id, ch] of challenges) if (ch.vence <= ahora) challenges.delete(id);
	const id = randomUUID();
	challenges.set(id, { userId, vence: ahora + CHALLENGE_TTL_MS });
	return id;
};

const takeChallenge = (id: string): string | null => {
	const ch = challenges.get(id);
	if (!ch) return null;
	challenges.delete(id);
	return ch.vence > Date.now() ? ch.userId : null;
};

const codeSchema = v.pipe(v.string(), v.regex(/^\d{6}$/, 'el código debe medir 6 dígitos'));

/** Contrato GET /auth/2fa/estado: dice si el TOTP está activo. */
export const TwoFactorStatusContract = {
	path: '/auth/2fa/estado',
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

/** Contrato POST /auth/2fa/setup: genera el secreto (se muestra una vez). */
export const SetupTwoFactorContract = {
	path: '/auth/2fa/setup',
	method: 'POST',
	summary: 'Start TOTP setup for the current user.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [],
	O: v.looseObject({ secreto: v.string(), url: v.string() }),
	outcomes: { 200: 'Secreto generado', 400: 'Ya está activo' },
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
	return { secreto: secret, url: otpauthUrl(secret, rows[0].username) };
});

/** Contrato POST /auth/2fa/enable: activa el TOTP con un código válido. */
export const EnableTwoFactorContract = {
	path: '/auth/2fa/enable',
	method: 'POST',
	summary: 'Enable TOTP after proving a valid code.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [{ from: 'body', schema: v.object({ codigo: codeSchema }) }],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Segundo factor activo', 400: 'Código inválido o sin setup' },
	examples: [{ title: 'activar', sends: { codigo: '123456' }, answers: { activo: true } }]
} satisfies Contract;

/** Símbolo exportado `enableTwoFactor`. */
export const enableTwoFactor = defineEndpoint(EnableTwoFactorContract, async (ctx) => {
	const body = ctx.body as { codigo: string };
	const rows = await orm()
		.select({ secreto: users.totpSecreto, activo: users.totpActivo })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]?.secreto || rows[0].activo)
		throw new HTTPException(400, { message: 'Datos inválidos: primero generá el secreto' });
	if (!verifyCode(rows[0].secreto, body.codigo)) {
		log.info(JSON.stringify({ evento: '2fa código inválido', ...{ userId: ctx.user!.userId } }));
		throw new HTTPException(400, { message: 'Datos inválidos: código incorrecto' });
	}
	await orm()
		.update(users)
		.set({ totpActivo: true })
		.where(eq(users.id, ctx.user!.userId));
	log.info(JSON.stringify({ evento: '2fa activado', ...{ userId: ctx.user!.userId } }));
	return { activo: true };
});

/** Contrato POST /auth/2fa/disable: apaga el TOTP con la clave. */
export const DisableTwoFactorContract = {
	path: '/auth/2fa/disable',
	method: 'POST',
	summary: 'Disable TOTP after proving the password.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [
		{
			from: 'body',
			schema: v.object({ clave: v.pipe(v.string(), v.minLength(1, 'la clave no puede estar vacía')) })
		}
	],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Segundo factor apagado', 401: 'Clave inválida' },
	examples: [{ title: 'apagar', sends: { clave: 'secreta123' }, answers: { activo: false } }]
} satisfies Contract;

/** Símbolo exportado `disableTwoFactor`. */
export const disableTwoFactor = defineEndpoint(DisableTwoFactorContract, async (ctx, c) => {
	const body = ctx.body as { clave: string };
	const who = await orm()
		.select({ username: users.username })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!who[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await checkCredentials(who[0].username, body.clave, ipOf(c));
	await orm()
		.update(users)
		.set({ totpActivo: false, totpSecreto: null })
		.where(eq(users.id, ctx.user!.userId));
	log.info(JSON.stringify({ evento: '2fa desactivado', ...{ userId: ctx.user!.userId } }));
	return { activo: false };
});

/** Contrato POST /auth/2fa/desafio: cierra el login con desafío + código. */
export const ConfirmChallengeContract = {
	path: '/auth/2fa/desafio',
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
	outcomes: { 200: 'Sesión abierta', 400: 'Desafío vencido', 401: 'Código inválido' },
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
	const userId = takeChallenge(body.desafio);
	if (!userId) throw new HTTPException(400, { message: 'Datos inválidos: desafío vencido o usado' });
	const rows = await orm()
		.select({
			username: users.username,
			accountType: users.accountType,
			rol: roles.name,
			vemail: users.vemail,
			terminosVersion: users.termsVersion,
			secreto: users.totpSecreto,
			activo: users.totpActivo
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	if (!found?.secreto || !found.activo || !verifyCode(found.secreto, body.codigo)) {
		log.info(JSON.stringify({ evento: '2fa desafío fallido', ...{ userId } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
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
