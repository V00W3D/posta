// TYPE: Functional
// ROLE: Pedido y confirmacion de codigos de verificacion.
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { tokens, users } from '../../../schema/auth.ts';
import { msOf, nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { clearAsync, limit, recordAsync } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { notify } from '../../notify/channel.ts';
import { code6, consume, emit, mask, searchCode, type TokenKind } from './session.ts';
import { str } from './account-schemas.ts';
import { confirmEmailChangeCode, confirmPhoneChangeCode, error400 } from './account-svc.ts';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── verify.ts:  Endpoints POST /auth/verificar/* (pedido y confirmación de códigos). ──

/** Símbolo exportado `VerifyRequestInput`. */
export const VerifyRequestInput = v.object({
	value: str(3, 320, 'el destino no puede estar vacío')
});

/** Símbolo exportado `VerifyConfirmInput`. */
export const VerifyConfirmInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});


/**
 * Builds a send-code contract for the given channel path.
 * Every channel shares guards (origin + session + quota) and shape.
 */
const sendContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: VerifyRequestInput }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 200: 'Código enviado' },
	examples: [{ title: 'pide código', sends: { value: 'j@x.com' }, answers: { expires_in_secs: 900 } }]
});

/**
 * Builds a confirm-code contract for the given channel path.
 * Wrong or reused codes fail with 400; the 5th miss answers 429.
 */
const confirmContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: VerifyConfirmInput }],
	O: v.looseObject({ verified: v.boolean() }),
	outcomes: {
		200: 'Verificado',
		400: 'Código inválido',
	},
	examples: [{ title: 'confirma código', sends: { code: '123456' }, answers: { verified: true } }]
});

/** Canal válido para pedir o confirmar un código de verificación. */
export const VerificationChannel = v.picklist(['email', 'telefono']);

/** Request-code contract: asking for a code creates a verification of the channel. */
export const RequestVerificationContract = {
	path: '/me/verificaciones',
	method: 'POST',
	summary: 'Ask for a verification code on the channel.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: v.object({ canal: VerificationChannel, destino: str(3, 320, 'el destino no puede estar vacío') }) }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 202: 'Código enviado' },
	examples: [{ title: 'pide código', sends: { canal: 'email', destino: 'j@x.com' }, answers: { expires_in_secs: 900 } }]
} satisfies Contract;

/** Confirm-code contract: checking the code verifies the channel. */
export const ConfirmVerificationContract = {
	path: '/me/verificaciones/:canal',
	method: 'PATCH',
	summary: 'Confirm the verification code of the channel.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [
		{ from: 'params', schema: v.object({ canal: VerificationChannel }) },
		{ from: 'body', schema: VerifyConfirmInput }
	],
	O: v.looseObject({ verificado: v.boolean() }),
	outcomes: { 200: 'Verificado', 400: 'Código inválido' },
	examples: [{ title: 'confirma código', sends: { codigo: '123456' }, answers: { verificado: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /me/verificaciones.
 * Mount it with `app.route('/', requestVerificationCode)`.
 */
export const requestVerificationCode = defineEndpoint(RequestVerificationContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { canal: 'email' | 'telefono'; destino: string };
	const kind: VerifyKind = body.canal === 'email' ? 'email_verify' : 'phone_verify';
	const secs = await requestVerification(ctx.user.userId, kind, String(body.destino));
	return { status: 202, body: { expires_in_secs: secs } };
});

/**
 * Ready Hono app answering PATCH /me/verificaciones/:canal.
 * Mount it with `app.route('/', confirmVerificationCode)`.
 */
export const confirmVerificationCode = defineEndpoint(ConfirmVerificationContract, async (ctx) => {
	// Acepta el código de cambio (flujo PATCH /me/contacto) o el de verificación directa.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const channel = String(ctx.params['canal']);
	const code = String(ctx.body['code']);
	if (channel === 'email') {
		try {
			const email = await confirmEmailChangeCode(ctx.user.userId, code);
			return { verificado: true, email };
		} catch (e) {
			if (!(e instanceof HTTPException) || e.status !== 400) throw e;
		}
		await confirmVerification(ctx.user.userId, 'email_verify', 'vemail', code);
		return { verificado: true };
	}
	try {
		const phone = await confirmPhoneChangeCode(ctx.user.userId, code);
		return { verificado: true, phone };
	} catch (e) {
		if (!(e instanceof HTTPException) || e.status !== 400) throw e;
	}
	await confirmVerification(ctx.user.userId, 'phone_verify', 'vphone', code);
	return { verificado: true };
});

// Verificación de email/teléfono, antes en services/verify.ts.

/** Símbolo exportado `VERIFY_SECS`. */
export const VERIFY_SECS = 600;
const RESEND_SECS = 60;

/** Símbolo exportado `VerifyKind`. */
export type VerifyKind = 'email_verify' | 'phone_verify';



// Verificación por canal: pide un código y lo envía por la interfaz Canal.
// Propósito: emitir un código solo si el dato existe y aún no está verificado.
// Falla si: falta el dato en el perfil (400), ya verificado (400), formato inválido (400).
/** Símbolo exportado `requestVerification`. */
export const requestVerification = async (
	userId: string,
	kind: VerifyKind,
	value: string
): Promise<number> => {
	const target = kind === 'email_verify' ? value.trim().toLowerCase() : value.trim();
	if (!target) throw error400('Datos inválidos: el destino no puede estar vacío');
	if (kind === 'email_verify' && (!target.includes('@') || !target.includes('.'))) {
		throw error400('Datos inválidos: dirección inválida');
	}
	if (kind === 'phone_verify' && target.length < 6) {
		throw error400('Datos inválidos: el teléfono es muy corto');
	}
	const rows = await orm()
		.select({ email: users.email, phone: users.phone, vemail: users.vemail, vphone: users.vphone })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const u = rows[0];
	if (!u) throw error400('Datos inválidos: usuario inexistente');
	if (kind === 'email_verify') {
		if (!u.email) throw error400('Datos inválidos: no cargaste ningún email');
		if (u.vemail) throw error400('Datos inválidos: el email ya está verificado');
	} else {
		if (!u.phone) throw error400('Datos inválidos: no cargaste ningún teléfono');
		if (u.vphone) throw error400('Datos inválidos: el teléfono ya está verificado');
	}
	// Reenvío: si el último código vigente se emitió hace menos de 60 s → 429.
	const previous = await orm()
		.select({ createdAt: tokens.createdAt })
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, kind as TokenKind),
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
			throw new HTTPException(429, {
				message: 'Esperá antes de pedir otro código',
				cause: { retryAfterSecs: waitSecs }
			});
		}
	}
	const code = code6();
	await emit({
		userId,
		kind: kind as TokenKind,
		ttlSecs: VERIFY_SECS,
		payload: target,
		code
	});
	log.info(
		JSON.stringify({
			evento: 'código de verificación enviado (sin SMTP/SMS real)',
			destino: mask(target)
		})
	);
	void notify({
		to: target,
		template: kind === 'email_verify' ? 'verificar_email' : 'verificar_telefono',
		data: { codigo: code }
	});
	return VERIFY_SECS;
}

// Confirma el código en un solo uso; al 5to fallo queda bloqueado (429).
// Propósito: validar el código sin oráculo; inválido, vencido o reutilizado dan el mismo 400.
// Falla si: código erróneo/ausente/vencido/reusado (400), bloqueado por intentos o rate-limit (429).
/** Símbolo exportado `confirmVerification`. */
export const confirmVerification = async (
	userId: string,
	kind: VerifyKind,
	column: 'vemail' | 'vphone',
	code: string
): Promise<void> => {
	const waitSecs = await recordAsync('verify', `${userId}:${kind}`);
	if (waitSecs != null)
		throw new HTTPException(429, {
			message: 'Cupo agotado',
			cause: { retryAfterSecs: waitSecs }
		});
	let row;
	try {
		row = await searchCode(userId, kind as TokenKind, code);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	await clearAsync('verify', `${userId}:${kind}`);
	await clearAsync('verify', `u:${userId}`);
	await consume(row.id);
	await orm()
		.update(users)
		.set(column === 'vemail' ? { vemail: row.payload ?? '' } : { vphone: row.payload ?? '' })
		.where(eq(users.id, userId));
}
