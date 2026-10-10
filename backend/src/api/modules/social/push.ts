// TYPE: Functional
// ROLE: Endpoints /me/push (suscripción Web Push) + entrega best-effort.
// RESPONSIBILITY: Guardar/borrar suscripciones del navegador, exponer la clave
// pública VAPID y empujar cada aviso al push service sin romper notify().
// MAIN OPERATION: subscribePush/upsert, removePush/delete, pushKey/publica; deliverPush envía y borra 404/410.

import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { pushSubscriptions } from '../../../schema/social.ts';
import { sendPush, vapidKeys, type PushSubscription } from './webpush.ts';
import type { NotificationType } from './notifications-svc.ts';

const PushBody = v.object({
	endpoint: v.pipe(v.string(), v.minLength(1)),
	p256dh: v.pipe(v.string(), v.minLength(1)),
	auth: v.pipe(v.string(), v.minLength(1))
});

const EndpointBody = v.object({ endpoint: v.pipe(v.string(), v.minLength(1)) });

/** The contract removes all doubt: session write, upsert por (usuario, endpoint). */
export const SubscribePushContract = {
	path: '/me/push/suscripcion',
	method: 'POST',
	summary: 'Save the browser push subscription.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PushBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'push', sends: { endpoint: 'https://x', p256dh: 'y', auth: 'z' }, answers: {} }]
} satisfies Contract;

/** Ready Hono app answering POST /me/push/suscripcion. */
export const subscribePush = defineEndpoint(SubscribePushContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as Record<string, string>;
	await orm()
		.insert(pushSubscriptions)
		.values({ userId: ctx.user.userId, endpoint: body['endpoint'], p256dh: body['p256dh'], auth: body['auth'] })
		.onConflictDoUpdate({
			target: [pushSubscriptions.userId, pushSubscriptions.endpoint],
			set: { p256dh: body['p256dh'], auth: body['auth'] }
		});
	return {};
});

/** The contract removes all doubt: session write, borra una suscripción propia. */
export const RemovePushContract = {
	path: '/me/push/suscripcion',
	method: 'DELETE',
	summary: 'Remove a browser push subscription.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: EndpointBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'push', sends: { endpoint: 'https://x' }, answers: {} }]
} satisfies Contract;

/** Ready Hono app answering DELETE /me/push/suscripcion. */
export const removePush = defineEndpoint(RemovePushContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as Record<string, string>;
	await orm().delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, body['endpoint']));
	return {};
});

/** The contract removes all doubt: lectura con sesión, null si el push está apagado. */
export const PushKeyContract = {
	path: '/me/push/clave',
	method: 'GET',
	summary: 'Read the VAPID public key.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'clave', answers: { publicKey: null } }]
} satisfies Contract;

/** Ready Hono app answering GET /me/push/clave. */
export const pushKey = defineEndpoint(PushKeyContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return { publicKey: vapidKeys()?.publicKey ?? null };
});

/** Título y cuerpo por tipo de aviso (lo que muestra el navegador). */
const pushText = (type: NotificationType): { title: string; body: string } => {
	const map: Record<NotificationType, { title: string; body: string }> = {
		seguidor_nuevo: { title: 'Posta', body: 'Tenés un seguidor nuevo.' },
		solicitud_seguimiento: { title: 'Posta', body: 'Te pidieron seguimiento.' },
		solicitud_aceptada: { title: 'Posta', body: 'Aceptaron tu solicitud.' },
		adhesion: { title: 'Posta', body: 'Alguien se sumó a tu publicación.' },
		mensaje_posta: { title: 'Posta', body: 'Te escribieron en tu publicación.' },
		mensaje_directo: { title: 'Posta', body: 'Tenés un mensaje directo.' },
		resuelta: { title: 'Posta', body: 'Tu publicación se resolvió.' },
		invitacion_grupo: { title: 'Posta', body: 'Te invitaron a un grupo.' },
		solicitud_grupo: { title: 'Posta', body: 'Pidieron unirse a tu grupo.' },
		moderacion: { title: 'Posta', body: 'Hay una novedad de moderación.' },
		pareja: { title: 'Posta', body: 'Tenés un vínculo nuevo.' },
		amistad: { title: 'Posta', body: 'Tenés una amistad nueva.' },
		mejor: { title: 'Posta', body: 'Sos mejor amigo de alguien.' },
		datos_listos: { title: 'Posta', body: 'Tu copia de datos está lista.' }
	};
	return map[type];
};

/**
 * Empuja un aviso a todos los navegadores del destinatario (best-effort).
 * @param userId Destinatario.
 * @param type Tipo de aviso (define título y cuerpo).
 * @returns Cantidad de envíos aceptados (2xx).
 */
/** Símbolo exportado `deliverPush`. */
export const deliverPush = async (userId: string, type: NotificationType): Promise<number> => {
	const keys = vapidKeys();
	if (!keys) return 0;
	const subs = (await orm()
		.select({
			endpoint: pushSubscriptions.endpoint,
			p256dh: pushSubscriptions.p256dh,
			auth: pushSubscriptions.auth
		})
		.from(pushSubscriptions)
		.where(eq(pushSubscriptions.userId, userId))) as PushSubscription[];
	const text = pushText(type);
	let ok = 0;
	for (const sub of subs) {
		try {
			const r = await sendPush(sub, { title: text.title, body: text.body, url: '/notificaciones' }, keys);
			if (r.status >= 200 && r.status < 300) ok++;
			else if (r.status === 404 || r.status === 410)
				await orm().delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, sub.endpoint));
		} catch { /* best-effort: el aviso ya quedó */ }
	}
	return ok;
};
