// TYPE: Functional
// ROLE: Pedido y confirmación del código de verificación del correo.
// RESPONSIBILITY: Emitir un código de 6 dígitos solo si el correo existe y no
//                  está verificado, enviarlo por el canal de correo y consumirlo
//                  en un solo uso sin dar pistas sobre el motivo del fallo.
// DEFINES: RequestVerificationContract, ConfirmVerificationContract,
//          requestVerificationCode, confirmVerificationCode, requestVerification,
//          confirmVerification, VERIFY_SECS, VerifyRequestInput, VerifyConfirmInput.

import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { tokens, users } from '../../../schema/auth.ts';
import { msOf, nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { clearAsync, limit, recordAsync } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { notify } from '../../notify/channel.ts';
import { consume, emit, mask, searchLong, type TokenKind } from './session.ts';
import { str } from './account-schemas.ts';
import { confirmEmailChangeCode, error400 } from './account-svc.ts';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── verify.ts:  Endpoints /me/verificaciones (código del correo). ──

/** Body al pedir el código: el destino (el correo a verificar). */
export const VerifyRequestInput = v.object({
	value: str(3, 320, 'el destino no puede estar vacío')
});

/** Body al confirmar: el token del enlace que llegó por correo. */
export const VerifyConfirmInput = v.object({
	token: str(16, 200, 'el enlace no trae un token válido')
});

/**
 * Contrato para pedir el código: crea la verificación del correo.
 * Guardas comunes: origen, sesión y cupo.
 */
export const RequestVerificationContract = {
	path: '/me/verificaciones',
	method: 'POST',
	summary: 'Ask for the email verification code.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: VerifyRequestInput }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 202: 'Código enviado' },
	examples: [{ title: 'pide código', sends: { value: 'j@x.com' }, answers: { expires_in_secs: 900 } }]
} satisfies Contract;

/** Contrato para confirmar: validar el código marca el correo como verificado. */
export const ConfirmVerificationContract = {
	path: '/me/verificaciones',
	method: 'PATCH',
	summary: 'Confirm the email verification code.',
	tags: ['auth'],
	// Sin sesión: el token del enlace es la prueba. Así el correo se puede abrir
	// desde otro dispositivo o con la app cerrada, que es lo que se busca.
	guards: [enforceOrigin, limit('verify')],
	I: [{ from: 'body', schema: VerifyConfirmInput }],
	O: v.looseObject({ verificado: v.boolean() }),
	outcomes: { 200: 'Verificado', 400: 'Código inválido' },
	examples: [{ title: 'confirma código', sends: { code: '123456' }, answers: { verificado: true } }]
} satisfies Contract;

/** Pide el código para el correo de la cuenta. */
export const requestVerificationCode = defineEndpoint(RequestVerificationContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { value: string };
	const secs = await requestVerification(ctx.user.userId, String(body.value));
	return { status: 202, body: { expires_in_secs: secs } };
});

/** Confirma el código: sirve el de verificación y el de cambio de correo. */
export const confirmVerificationCode = defineEndpoint(ConfirmVerificationContract, async (ctx) => {
	const token = String(ctx.body['token']);
	// Cambio de email: lo resuelve el token, no la sesión.
	try {
		const email = await confirmEmailChangeCode(null, token);
		return { verificado: true, email };
	} catch (e) {
		if (!(e instanceof HTTPException) || e.status !== 400) throw e;
	}
	await confirmVerification(token);
	return { verificado: true };
});

/** Vida del código de verificación, en segundos. */
export const VERIFY_SECS = 600;
const RESEND_SECS = 60;

// Pide un código para el correo de la cuenta y lo envía por el canal de correo.
// Propósito: emitir un código solo si el correo existe y aún no está verificado.
// Falla si: falta el correo en el perfil (400), ya verificado (400), formato inválido (400).
/** Emite el token del enlace de verificación y devuelve cuántos segundos vale. */
export const requestVerification = async (userId: string, value: string): Promise<number> => {
	const target = value.trim().toLowerCase();
	if (!target) throw error400('Datos inválidos: el destino no puede estar vacío');
	if (!target.includes('@') || !target.includes('.')) throw error400('Datos inválidos: dirección inválida');
	const rows = await orm()
		.select({ email: users.email, vemail: users.vemail })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const u = rows[0];
	if (!u) throw error400('Datos inválidos: usuario inexistente');
	if (!u.email) throw error400('Datos inválidos: no cargaste ningún email');
	if (u.vemail) throw error400('Datos inválidos: el email ya está verificado');
	// Reenvío: si el último enlace vigente se emitió hace menos de 60 s → 429.
	const previous = await orm()
		.select({ createdAt: tokens.createdAt })
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, 'email_verify' as TokenKind),
				isNull(tokens.usedAt),
				isNull(tokens.revokedAt),
				gt(tokens.expiresAt, sql`now()`)
			)
		)
		.orderBy(desc(tokens.createdAt))
		.limit(1);
	if (previous[0]) {
		const elapsedSecs = (nowMs() - msOf(previous[0].createdAt)) / 1000;
		if (elapsedSecs < RESEND_SECS) {
			const waitSecs = Math.ceil(RESEND_SECS - elapsedSecs);
			throw new HTTPException(429, { message: 'Esperá antes de pedir otro correo', cause: { retryAfterSecs: waitSecs } });
		}
	}
	const issued = await emit({ userId, kind: 'email_verify' as TokenKind, ttlSecs: VERIFY_SECS, payload: target });
	// Enlace absoluto: en el correo una ruta relativa no lleva a ningún lado.
	// FRONTEND_URL acepta varias separadas por coma: vale la primera, y en prod
	// nunca una local, que en el teléfono no abre nada.
	const lista = (process.env.FRONTEND_URL ?? '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
	const publica = lista.find((o) => !/\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:|$)/.test(o));
	const raiz = publica ?? lista[0] ?? 'http://localhost:1420';
	log.info(JSON.stringify({ evento: 'enlace de verificación enviado', destino: mask(target) }));
	void notify({ to: target, template: 'verificar_email', data: { enlace: `${raiz}/verificar?t=${issued.raw}` } });
	return VERIFY_SECS;
};

// Confirma el código en un solo uso; al 5to fallo queda bloqueado (429).
// Propósito: validar el código sin oráculo; inválido, vencido o reutilizado dan el mismo 400.
// Falla si: código erróneo/ausente/vencido/reusado (400), bloqueado por intentos o rate-limit (429).
/** Consume el token del enlace y marca la dirección del payload como verificada. */
export const confirmVerification = async (token: string): Promise<void> => {
	let row;
	try {
		row = await searchLong(token.trim());
	} catch {
		throw error400('Datos inválidos: el enlace no vale o ya se usó');
	}
	if (row.kind !== 'email_verify') throw error400('Datos inválidos: el enlace no es de verificación');
	await consume(row.id);
	await orm()
		.update(users)
		.set({ vemail: row.payload ?? '' })
		.where(eq(users.id, row.userId));
};

