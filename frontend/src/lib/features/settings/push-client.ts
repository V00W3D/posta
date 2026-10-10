// TYPE: Functional
// ROLE: Cliente Web Push del navegador (registro + suscripción).
// RESPONSIBILITY: Registrar /sw.js, pedir permiso, suscribirse con la clave
// VAPID del servidor y guardar/borrar la suscripción vía /me/push.
// MAIN OPERATION: enablePush registra+suscribe+guarda; disablePush borra+desuscribe.

import { http } from '$lib/core/http';
import { Rutas } from '$lib/core/rutas';

/** Estado del push en este navegador. */
export type PushState = 'off' | 'on' | 'blocked' | 'unsupported';

/** Dice si el navegador sabe hacer push. */
export const pushSupported = (): boolean =>
	typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

/** Base64url → bytes (la clave VAPID que da el servidor). */
const keyToBytes = (b64u: string): Uint8Array => {
	const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
};

/** Suscripción cruda del navegador (o null si no hay). */
const currentRaw = async (): Promise<PushSubscription | null> => {
	const reg = await navigator.serviceWorker.getRegistration('/sw.js');
	if (!reg) return null;
	return (await reg.pushManager.getSubscription()) as PushSubscription | null;
};

/**
 * Estado actual del push en este navegador.
 * @returns on/off/blocked/unsupported.
 */
/** Símbolo exportado `readPushState`. */
export const readPushState = async (): Promise<PushState> => {
	if (!pushSupported()) return 'unsupported';
	if (Notification.permission === 'denied') return 'blocked';
	const sub = await currentRaw();
	return sub ? 'on' : 'off';
};

/**
 * Activa el push en este navegador (registro + permiso + suscripción + guardado).
 * @returns Estado final.
 */
/** Símbolo exportado `enablePush`. */
export const enablePush = async (): Promise<PushState> => {
	if (!pushSupported()) return 'unsupported';
	const reg = await navigator.serviceWorker.register('/sw.js');
	const granted = await Notification.requestPermission();
	if (granted !== 'granted') return 'blocked';
	const { publicKey } = await http.get<{ publicKey: string | null }>(Rutas.PushKey.path());
	if (!publicKey) return 'off';
	const sub = (await reg.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: keyToBytes(publicKey).buffer as ArrayBuffer
	})) as PushSubscription & { toJSON(): { endpoint: string; keys: { p256dh: string; auth: string } } };
	const json = sub.toJSON();
	if (!json.keys) throw new Error('Sin claves');
	await http.post(Rutas.SubscribePush.path(), {
		endpoint: json.endpoint,
		p256dh: json.keys.p256dh,
		auth: json.keys.auth
	});
	return 'on';
};

/**
 * Desactiva el push en este navegador (borra en el servidor + desuscribe).
 * @returns Estado final.
 */
/** Símbolo exportado `disablePush`. */
export const disablePush = async (): Promise<PushState> => {
	const sub = await currentRaw();
	if (sub) {
		try {
			await http.del(Rutas.RemovePush.path(), { endpoint: sub.endpoint });
		} catch { /* igual se desuscribe local */ }
		await sub.unsubscribe();
	}
	return Notification.permission === 'denied' ? 'blocked' : 'off';
};
