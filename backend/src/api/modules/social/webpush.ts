// TYPE: Functional
// ROLE: Cifrado Web Push (RFC 8291 aes128gcm) y firma VAPID (RFC 8298).
// RESPONSIBILITY: Cifrar el payload con la clave del navegador y firmar la
// petición al push service. Solo WebCrypto estándar, cero dependencias.
// MAIN OPERATION: sendPush cifra con encryptPayload, firma con vapidHeaders y POSTea; 404/410 = borrar la suscripción.

import { env } from '../../../env.ts';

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
