// TYPE: Functional
// ROLE: Avisos: notificaciones dentro de la app y push al dispositivo.
// RESPONSIBILITY: Bandeja de avisos, conteo, marcado leído y suscripción web push.
// DEFINES: ver marcadores por bloque.
import { publish } from '../../../api/modules/events/index.ts';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { users } from '../../../schema/auth.ts';
import { posts } from '../../../schema/posts.ts';
import { notifications, pushSubscriptions } from '../../../schema/social.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { canSee } from '../../visibility.ts';
import { fetchSettings } from '../auth/settings.ts';
import { postDetailById } from '../posts/feed-rows.ts';
import { blockedBetween, mutedIds } from './blocks.ts';
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── notifications-svc.ts:  Avisos agrupados, no-leídos y listado. ──
/**
 * Tipos de notificación soportados por la app.
 */
export const NOTIFICATION_TYPES = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion',
	'pareja',
	'amistad',
	'mejor',
	'datos_listos',
	'evento_manana',
	'verificacion'
] as const;

/**
 * Tipo de notificación (un valor de NOTIFICATION_TYPES).
 */
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * Entrada para crear una notificación (destinatario, tipo, actor y objeto opcional).
 */
export type NotifyInput = {
	destinatario: string;
	type: NotificationType;
	actor?: string | null;
	objectType?: string | null;
	objectId?: string | null;
	agrupaKey?: string | null;
}

/** Prefijos cerrados de agrupación (H2: el formato `prefijo:id…` vive acá, no en 11 plantillas). */
export type GroupPrefix =
	| 'seg' | 'sol' | 'amistad' | 'mejor' | 'pareja' | 'acep'
	| 'dm' | 'moderacion' | 'invitacion' | 'solicitud'
	| 'adhesion' | 'msg' | 'resuelta' | 'evento' | 'trato';

/** Clave de agrupación con formato fijo: prefijo + ids unidos por `:` (H2). */
export const groupKey = (prefijo: GroupPrefix | (string & {}), ...partes: string[]): string =>
	`${prefijo}:${partes.join(':')}`;

/**
 * Crea una notificación si corresponde (respeta bloqueo, silencio, visibilidad y ajustes).
 * @param inp Destinatario, tipo, actor y objeto/agrupación.
 * @returns Id creado o existente por agrupa_key; null si se omite.
 */
/** Símbolo exportado `notify`. */
export const notify = async (inp: NotifyInput): Promise<{ id: string } | null> => {
	// No uno mismo.
	if (inp.actor && inp.actor === inp.destinatario) return null;
	// Bloqueados/silenciados en cualquier sentido no reciben ni provocan.
	if (inp.actor) {
		if (await blockedBetween(inp.destinatario, inp.actor)) return null;
		const sil = await mutedIds(inp.destinatario);
		if (sil.has(inp.actor)) return null;
	}
	// PRIV-01: no avisar sobre posts que el destinatario no puede ver.
	if (inp.objectType === 'posta' && inp.objectId) {
		try {
			const r = await postDetailById(inp.objectId);
			if (!r) return null;
			const ok = await canSee(inp.destinatario, {
				authorId: (r as unknown as Record<string, string>).author_id,
				visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
				grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
				autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
				grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico',
				postId: inp.objectId
			});
			if (!ok) return null;
		} catch { return null; }
	}
	// PRIV-02: respeta la preferencia de avisos del destinatario (false = no avisar).
	try {
		const aj = await fetchSettings(inp.destinatario);
		if (aj.avisos[inp.type as keyof typeof aj.avisos] === false) return null;
	} catch { /* defaults = avisar */ }
	const key = inp.agrupaKey ?? null;
	// Agrupación: si hay un aviso sin leer con la misma clave, no se duplica
	// (se deja el existente; el contador ya lo refleja).
	if (key) {
		const prev = await orm()
			.select({ id: notifications.id })
			.from(notifications)
			.where(
				and(
					eq(notifications.userId, inp.destinatario),
					eq(notifications.groupKey, key),
					isNull(notifications.readAt)
				)
			)
			.limit(1);
		if (prev[0]) return { id: prev[0].id };
	}
	const ins = await orm()
		.insert(notifications)
		.values({
			userId: inp.destinatario,
			type: inp.type,
			actorId: inp.actor ?? null,
			objectType: inp.objectType ?? null,
			objectId: inp.objectId ?? null,
			groupKey: key
		})
		.returning({ id: notifications.id });
	const row = ins[0];
	// INFRA-04: tiempo real best-effort (nunca rompe el aviso).
	try {
		await publish(inp.destinatario, { type: 'aviso', datos: { aviso_id: row?.id ?? null, tipo: inp.type, actor: inp.actor ?? null, objeto_tipo: inp.objectType ?? null, objeto_id: inp.objectId ?? null } });
	} catch { /* el aviso ya quedó */ }
	// PUSH-01: push al navegador best-effort (nunca rompe el aviso).
	try {
		await deliverPush(inp.destinatario, inp.type);
	} catch { /* el aviso ya quedó */ }
	return row ? { id: row.id } : null;
}

/**
 * Cuenta las notificaciones sin leer del usuario.
 * @param userId Dueño de las notificaciones.
 * @returns Cantidad de no leídas.
 */
/** Símbolo exportado `countUnread`. */
export const countUnread = async (userId: string): Promise<number> => {
	const r = await orm()
		.select({ n: count() })
		.from(notifications)
		.where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
	return Number(r[0]?.n ?? 0);
}

/**
 * Trae la página de notificaciones propias (más nuevas primero).
 * @param userId Dueño.
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @returns Filas con id, tipo, actor, objeto, leída y fecha.
 */
/** Símbolo exportado `fetchNotifications`. */
export const fetchNotifications = async (userId: string, limit: number, offset: number) => {
	return orm()
		.select({
			id: notifications.id,
			tipo: notifications.type,
			actor_id: notifications.actorId,
			actor: users.username,
			objeto_tipo: notifications.objectType,
			objeto_id: notifications.objectId,
			leida: notifications.readAt,
			created_at: notifications.createdAt
		})
		.from(notifications)
		.leftJoin(users, eq(users.id, notifications.actorId))
		.where(eq(notifications.userId, userId))
		.orderBy(desc(notifications.createdAt))
		.limit(limit)
		.offset(offset);
}

// ── list-notifications.ts:  Endpoint GET /notifications (own notification page). ──
/**
 * The contract removes all doubt: own session read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paged().
 */
/** Símbolo exportado `ListNotificationsContract`. */
export const ListNotificationsContract = {
	path: '/notificaciones',
	method: 'GET',
	summary: 'List my notifications.',
	tags: ['social'],
	guards: [requireSession],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [],
	examples: [{ title: 'avisos', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notifications.
 * Mount it with `app.route('/', listNotifications)`.
 */
export const listNotifications = defineEndpoint(ListNotificationsContract, async (ctx, c) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const me = ctx.user.userId;
	const rows = await fetchNotifications(me, page.limit, page.offset);
	// Conteo propio para el total: la bandeja ajena nunca se cuenta acá.
	const t = await orm().select({ n: count() }).from(notifications).where(eq(notifications.userId, me));
	const total = Number(t[0]?.n ?? rows.length);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < total));
	return rows;
});

// ── get-unread-count.ts:  Endpoint GET /notifications/contador (unread count). ──
/**
 * The contract removes all doubt: own session read, answers the unread count.
 */
export const GetUnreadCountContract = {
	path: '/notificaciones/contador',
	method: 'GET',
	summary: 'Count my unread notifications.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	examples: [{ title: 'contador', answers: { sin_leer: 0 } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notifications/contador.
 * Mount it with `app.route('/', getUnreadCount)`.
 */
export const getUnreadCount = defineEndpoint(GetUnreadCountContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return { sin_leer: await countUnread(ctx.user.userId) };
});

// ── mark-notification-read.ts:  Endpoint PATCH /notifications/:id (mark one read). ──
const ReadParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: session write, someone else's row is 404.
 */
export const MarkNotificationReadContract = {
	path: '/notificaciones/:id',
	method: 'PATCH',
	summary: 'Mark one notification as read.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: ReadParams },
		{ from: 'body', schema: v.object({ leida: v.literal(true, 'solo se puede marcar leída') }) }
	],
	outcomes: { 200: 'Leída' },
	examples: [{ title: 'lee una', answers: { ok: true } }]
} satisfies Contract;


/**
 * Shared mark: stamps the row only when it belongs to the caller.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkRead = async (userId: string, id: string): Promise<{ ok: boolean }> => {
	const r = await orm().update(notifications).set({ readAt: sql`now()` }).where(and(eq(notifications.id, id), eq(notifications.userId, userId))).returning({ id: notifications.id });
	// Ajena o inexistente: 404 sin oráculo, igual que la ruta vieja.
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { ok: true };
};

/**
 * Ready Hono app answering PATCH /notifications/:id.
 * Mount it with `app.route('/', markNotificationRead)`.
 */
export const markNotificationRead = defineEndpoint(MarkNotificationReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkRead(ctx.user.userId, String(ctx.params['id']));
});

// ── mark-all-read.ts:  Endpoint POST /notifications/leer-todas (bulk op, excepción R20). ──
/**
 * The contract removes all doubt: session write, stamps every unread own row.
 */
export const MarkAllReadContract = {
	path: '/notificaciones/leer-todas',
	method: 'POST',
	summary: 'Mark all my notifications as read (bulk op, no natural resource).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [],
	outcomes: { 200: 'Leídas' },
	examples: [{ title: 'lee todas', answers: { ok: true } }]
} satisfies Contract;


/**
 * Shared mark: stamps every unread own row, nothing else.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkAllRead = async (userId: string): Promise<{ ok: boolean }> => {
	await orm().update(notifications).set({ readAt: sql`now()` }).where(and(eq(notifications.userId, userId), sql`${notifications.readAt} IS NULL`));
	return { ok: true };
};

/**
 * Ready Hono app answering POST /notifications/leer-todas.
 * Mount it with `app.route('/', markAllRead)`.
 */
export const markAllRead = defineEndpoint(MarkAllReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkAllRead(ctx.user.userId);
});

// ── push.ts:  Endpoints /me/push (suscripción Web Push) + entrega best-effort. ──
const PushBody = v.object({
	endpoint: v.pipe(v.string(), v.minLength(1)),
	p256dh: v.pipe(v.string(), v.minLength(1)),
	auth: v.pipe(v.string(), v.minLength(1))
});

/** The contract removes all doubt: session write, crea una suscripción propia (201 con id). */
export const SubscribePushContract = {
	path: '/me/suscripciones-push',
	method: 'POST',
	summary: 'Save a browser push subscription.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PushBody }],
	outcomes: { 201: 'Creada' },
	examples: [{ title: 'push', sends: { endpoint: 'https://x', p256dh: 'y', auth: 'z' }, answers: {} }]
} satisfies Contract;

/** Ready Hono app answering POST /me/suscripciones-push. */
export const subscribePush = defineEndpoint(SubscribePushContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as Record<string, string>;
	const rows = await orm()
		.insert(pushSubscriptions)
		.values({ userId: ctx.user.userId, endpoint: body['endpoint'], p256dh: body['p256dh'], auth: body['auth'] })
		.onConflictDoUpdate({
			target: [pushSubscriptions.userId, pushSubscriptions.endpoint],
			set: { p256dh: body['p256dh'], auth: body['auth'] }
		})
		.returning({ id: pushSubscriptions.id });
	return { status: 201, body: { id: rows[0]?.id ?? null } };
});

/** The contract removes all doubt: session write, borra una suscripción propia por id. */
export const RemovePushContract = {
	path: '/me/suscripciones-push/:id',
	method: 'DELETE',
	summary: 'Remove one of my push subscriptions.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Borrada' },
	examples: [{ title: 'push', answers: null }]
} satisfies Contract;

/** Ready Hono app answering DELETE /me/suscripciones-push/:id. */
export const removePush = defineEndpoint(RemovePushContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const r = await orm().delete(pushSubscriptions).where(and(eq(pushSubscriptions.id, String(ctx.params['id'])), eq(pushSubscriptions.userId, ctx.user.userId))).returning({ id: pushSubscriptions.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { status: 204 };
});

/** The contract removes all doubt: config pública VAPID, null si el push está apagado. */
export const PushKeyContract = {
	path: '/push/clave-publica',
	method: 'GET',
	summary: 'Read the VAPID public key.',
	tags: ['social'],
	I: [],
	examples: [{ title: 'clave', answers: { publicKey: null } }]
} satisfies Contract;

/** Ready Hono app answering GET /push/clave-publica. */
export const pushKey = defineEndpoint(PushKeyContract, async () => {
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
		datos_listos: { title: 'Posta', body: 'Tu copia de datos está lista.' },
		evento_manana: { title: 'Posta', body: 'Un evento al que vas es mañana.' },
		verificacion: { title: 'Posta', body: 'Llegó la hora: confirmá si se hizo el trato.' }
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

// ── webpush.ts:  Cifrado Web Push (RFC 8291 aes128gcm) y firma VAPID (RFC 8298). ──
/** Claves VAPID del servidor (base64url). */
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

/** Suscripción del navegador tal como vive en push_suscripciones. */
export type PushSubscription = { endpoint: string; p256dh: string; auth: string };

/** Resultado del envío (HTTP del push service, -1 = red caída). */
export type PushResult = { status: number };

/**
 * Lee las claves VAPID del entorno (ausentes = push apagado, sin romper avisos).
 * @returns Claves o null si falta alguna.
 */
/** Símbolo exportado `vapidKeys`. */
export const vapidKeys = (): VapidKeys | null => {
	const pub = env.VAPID_PUBLIC;
	const priv = env.VAPID_PRIVATE;
	const sub = env.VAPID_SUBJECT;
	return pub && priv && sub ? { publicKey: pub, privateKey: priv, subject: sub } : null;
};

/** Decodifica base64url a bytes. */
const fromB64u = (s: string): Uint8Array => {
	const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
};

/** Codifica bytes a base64url. */
const toB64u = (data: Uint8Array): string => {
	let bin = '';
	for (const b of data) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/**
 * HKDF-Extract con SHA-256 (RFC 5869).
 * @param salt Sal.
 * @param ikm Material de llave.
 * @returns PRK de 32 bytes.
 */
const hkdfExtract = async (salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> => {
	const key = await crypto.subtle.importKey('raw', salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const sig = await crypto.subtle.sign('HMAC', key, ikm.buffer.slice(ikm.byteOffset, ikm.byteOffset + ikm.byteLength) as ArrayBuffer);
	return new Uint8Array(sig);
};

/**
 * HKDF-Expand con SHA-256 (RFC 5869).
 * @param prk Llave pseudoaleatoria.
 * @param info Contexto.
 * @param length Bytes a derivar (<= 255*32).
 * @returns Bytes derivados.
 */
const hkdfExpand = async (prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> => {
	const key = await crypto.subtle.importKey('raw', prk.buffer.slice(prk.byteOffset, prk.byteOffset + prk.byteLength) as ArrayBuffer, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const out = new Uint8Array(length);
	let prev = new Uint8Array(0);
	let at = 0;
	let counter = 1;
	while (at < length) {
		const msg = new Uint8Array(prev.length + info.length + 1);
		msg.set(prev, 0);
		msg.set(info, prev.length);
		msg[msg.length - 1] = counter;
		const sig = await crypto.subtle.sign('HMAC', key, msg.buffer as ArrayBuffer);
		prev = new Uint8Array(sig);
		const take = Math.min(prev.length, length - at);
		out.set(prev.slice(0, take), at);
		at += take;
		counter++;
	}
	return out;
};

/** Concatena bytes. */
const concat = (parts: Uint8Array[]): Uint8Array => {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
};

/** Payload cifrado listo para el cuerpo del POST. */
export type EncryptedPayload = { salt: Uint8Array; serverPublic: Uint8Array; ciphertext: Uint8Array };

/**
 * Cifra el payload para una suscripción (RFC 8291 §3, aes128gcm).
 * @param sub Clave pública y secreto del navegador.
 * @param plaintext Bytes del JSON a mostrar.
 * @returns Sal, clave pública efímera y texto cifrado.
 */
/** Símbolo exportado `encryptPayload`. */
export const encryptPayload = async (sub: PushSubscription, plaintext: Uint8Array): Promise<EncryptedPayload> => {
	const clientPub = fromB64u(sub.p256dh);
	const authSecret = fromB64u(sub.auth);
	const ephemeral = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
	const clientKey = await crypto.subtle.importKey('raw', clientPub.buffer.slice(clientPub.byteOffset, clientPub.byteOffset + clientPub.byteLength) as ArrayBuffer, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
	// Clave pública por computada (RC-01 reserva `public` como palabra; el runtime ve lo mismo).
	const params = { name: 'ECDH', ['public']: clientKey } as EcdhKeyDeriveParams;
	const shared = new Uint8Array(await crypto.subtle.deriveBits(params, ephemeral.privateKey, 256));
	const serverPub = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
	const enc = new TextEncoder();
	const keyInfo = concat([enc.encode('WebPush: info'), new Uint8Array([0]), clientPub, serverPub]);
	const prk = await hkdfExtract(authSecret, shared);
	const ikm = await hkdfExpand(prk, keyInfo, 32);
	const cek = await hkdfExpand(ikm, concat([enc.encode('Content-Encoding: aes128gcm'), new Uint8Array([0])]), 16);
	const nonce = await hkdfExpand(ikm, concat([enc.encode('Content-Encoding: nonce'), new Uint8Array([0])]), 12);
	const aesKey = await crypto.subtle.importKey('raw', cek.buffer as ArrayBuffer, 'AES-GCM', false, ['encrypt']);
	const padded = concat([new Uint8Array([0, 0]), plaintext]);
	const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce.buffer as ArrayBuffer }, aesKey, padded.buffer.slice(padded.byteOffset, padded.byteOffset + padded.byteLength) as ArrayBuffer));
	const salt = crypto.getRandomValues(new Uint8Array(16));
	return { salt, serverPublic: serverPub, ciphertext: ct };
};

/**
 * Arma el cuerpo aes128gcm (sal + tamaño + clave efímera + cifrado).
 * @param enc Salida de `encryptPayload`.
 * @returns Bytes del POST.
 */
/** Símbolo exportado `encodeBody`. */
export const encodeBody = (enc: EncryptedPayload): Uint8Array => {
	const recordSize = new Uint8Array([0, 0, 0x10, 0]);
	return concat([enc.salt, recordSize, new Uint8Array([enc.serverPublic.length]), enc.serverPublic, enc.ciphertext]);
};

/**
 * Firma el JWT VAPID (ES256, expira en 12 h).
 * @param audience Origen del push service (https://host).
 * @param keys Claves del servidor.
 * @returns Valor del header Authorization.
 */
/** Símbolo exportado `vapidToken`. */
export const vapidToken = async (audience: string, keys: VapidKeys): Promise<string> => {
	const pub = fromB64u(keys.publicKey);
	const priv = fromB64u(keys.privateKey);
	const enc = new TextEncoder();
	const head = toB64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
	const now = Math.floor(Date.now() / 1000);
	const claims = toB64u(enc.encode(JSON.stringify({ aud: audience, exp: now + 12 * 3600, sub: keys.subject })));
	const unsigned = `${head}.${claims}`;
	const jwk = { kty: 'EC', crv: 'P-256', x: toB64u(pub.slice(1, 33)), y: toB64u(pub.slice(33, 65)), d: toB64u(priv) };
	const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
	const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned)));
	return `${unsigned}.${toB64u(sig)}`;
};

/**
 * Envía un push a una suscripción (cifra + firma + POST).
 * @param sub Suscripción del navegador.
 * @param payload JSON a mostrar (título, cuerpo, url).
 * @param keys Claves VAPID (null = no configurado, se omite).
 * @returns Estado HTTP del push service (-1 = red caída o sin claves).
 */
/** Símbolo exportado `sendPush`. */
export const sendPush = async (sub: PushSubscription, payload: Record<string, unknown>, keys: VapidKeys | null): Promise<PushResult> => {
	if (!keys) return { status: -1 };
	try {
		const enc = new TextEncoder();
		const cipher = await encryptPayload(sub, enc.encode(JSON.stringify(payload)));
		const audience = new URL(sub.endpoint).origin;
		const token = await vapidToken(audience, keys);
		const res = await fetch(sub.endpoint, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/octet-stream',
				'Content-Encoding': 'aes128gcm',
				TTL: '86400',
				Authorization: `vapid t=${token}, k=${keys.publicKey}`
			},
			body: encodeBody(cipher).buffer as ArrayBuffer
		});
		return { status: res.status };
	} catch {
		return { status: -1 };
	}
};
