// TYPE: Functional
// ROLE: Endpoints POST /login + POST /auth/login (apertura de sesión única).
// RESPONSIBILITY: Declarar ambos contratos y abrir la sesión con el esquema en
// este archivo, dejando la cookie posta_sid.
// MAIN OPERATION: login is a ready Hono app.

import * as v from 'valibot';
import { ACCOUNT_LIMITS } from '../../../contracts/index.ts';
import { enforceOrigin, setSessionCookie, ipOf } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { openSession, checkCredentials } from './session-svc.ts';
import { createChallenge } from './two-factor.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';
// Contrato del login (identificador + clave), antes en contracts/login.ts.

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


