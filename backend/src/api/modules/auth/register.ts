// TYPE: Functional
// ROLE: Endpoints POST /register + POST /auth/register (alta con y sin sesión).
// RESPONSIBILITY: Declarar ambos contratos y crear la cuenta vía el service,
// abriendo sesión solo en la variante canónica.
// MAIN OPERATION: register (+ registerWithSession) are ready Hono apps.

import * as v from 'valibot';
import { RegisterInput, normalizarRegister } from '../../../modules/auth/contracts/register.ts';
import { exigirOrigen } from '../../../modules/auth/guard.ts';
import { setSessionCookie, ipDe } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { registrar } from '../../../modules/auth/services/register.ts';
import { abrirSesion } from '../../../modules/auth/services/login.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Plain account creation: no session opens, no cookie travels.
 * Idempotent by key (same key + same body replays the 201).
 */
export const RegisterContract = {
	path: '/register',
	method: 'POST',
	summary: 'Create an account without opening a session.',
	tags: ['auth'],
	guards: [exigirOrigen, limitar('register')],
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
	guards: [exigirOrigen, limitar('register')],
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
	const userId = await registrar(ctx.body as unknown as Parameters<typeof registrar>[0]);
	return { status: 201, body: { user_id: userId }, headers: { Location: `/admin/users/${userId}` } };
});

/**
 * Ready Hono app answering POST /auth/register.
 * Mount it with `app.route('/', registerWithSession)`.
 */
export const registerWithSession = defineEndpoint(RegisterWithSessionContract, async (ctx, c) => {
	// Misma creación que /register y además sesión abierta con cookie.
	const body = ctx.body as unknown as Parameters<typeof registrar>[0];
	const norm = normalizarRegister(body);
	await registrar(body);
	const out = await abrirSesion(norm.username, norm.password, c.req.header('user-agent') ?? '', ipDe(c), false);
	setSessionCookie(c, out.crudo, out.persistente);
	return {
		status: 201,
		body: {
			user_id: out.userId,
			username: out.username,
			tipo_cuenta: out.tipoCuenta,
			rol: out.rol,
			terminos_aceptados: out.terminosAceptados,
			terminos_version: out.terminosVersion
		}
	};
});
