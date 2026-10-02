// TYPE: Functional
// ROLE: Endpoints POST /login + POST /auth/login (apertura de sesión única).
// RESPONSIBILITY: Declarar ambos contratos y abrir la sesión vía el service,
// dejando la cookie posta_sid.
// MAIN OPERATION: login (+ loginAlias) are ready Hono apps.

import * as v from 'valibot';
import { LoginInput } from '../../../modules/auth/contracts/login.ts';
import { exigirOrigen, setSessionCookie, ipDe } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { abrirSesion } from '../../../modules/auth/services/login.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';

/**
 * Canonical login: opens the single session and sets the cookie.
 * The body never carries a token; the session travels by cookie.
 */
export const LoginContract = {
	path: '/auth/login',
	method: 'POST',
	summary: 'Open a session as an existing user.',
	tags: ['auth'],
	guards: [exigirOrigen, limitar('login')],
	I: [{ from: 'body', schema: LoginInput }],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: {
		200: 'Sesión abierta',
		400: 'Datos inválidos',
		401: 'Credenciales inválidas',
		403: 'Suspendida',
		429: 'Demasiados intentos'
	},
	examples: [
		{
			title: 'login con usuario',
			sends: { identifier: 'juan', password: 'secreta123' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' },
			code: 200
		}
	]
} satisfies Contract;

/** Same login under the compat alias path. */
export const LoginAliasContract = {
	...LoginContract,
	path: '/login',
	summary: 'Open a session as an existing user (alias).'
} satisfies Contract;

/**
 * Shared login: opens the session and writes the cookie on the raw context.
 * The endpoint only declares the door; the service owns the lookup rules.
 */
export const runLogin = async (ctx: Ctx, c: Context): Promise<Record<string, unknown>> => {
	const body = ctx.body as { identifier: string; password: string; recordarme?: boolean };
	const out = await abrirSesion(
		body.identifier,
		body.password,
		c.req.header('user-agent') ?? '',
		ipDe(c),
		body.recordarme ?? false
	);
	setSessionCookie(c, out.crudo, out.persistente);
	return {
		user_id: out.userId,
		username: out.username,
		tipo_cuenta: out.tipoCuenta,
		rol: out.rol,
		email_verificado: out.emailVerificado,
		terminos_aceptados: out.terminosAceptados,
		terminos_version: out.terminosVersion,
		...(out.restaurada ? { restaurada: true } : {})
	};
};

/**
 * Ready Hono app answering POST /auth/login.
 * Mount it with `app.route('/', login)`.
 */
export const login = defineEndpoint(LoginContract, async (ctx, c) => runLogin(ctx, c));

/**
 * Ready Hono app answering POST /login.
 * Mount it with `app.route('/', loginAlias)`.
 */
export const loginAlias = defineEndpoint(LoginAliasContract, async (ctx, c) => runLogin(ctx, c));
