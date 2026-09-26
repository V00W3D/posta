// TYPE: Functional
// ROLE: Coordinación del refresh entre pestañas y reintento único ante 401.
// RESPONSIBILITY: Lock por storage con timeout y decisión pura de reintento.
// MAIN OPERATION: tryAcquireRefreshLock (una pestaña refresca; las demás esperan).

/** Clave del lock entre pestañas (solo timestamp, ningún secreto). */
export const REFRESH_LOCK_KEY = 'posta-refresh-lock';

/** Clave del evento de logout entre pestañas (solo timestamp). */
export const LOGOUT_EVENT_KEY = 'posta-logout';

/** Timeout del lock: si el dueño muere, otra pestaña puede tomarlo (10s). */
export const REFRESH_LOCK_TTL_MS = 10_000;

/** Almacenamiento mínimo inyectable (localStorage en prod, memoria en tests). */
export interface LockStore {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

/**
 * Intenta tomar el lock de refresh: true si esta pestaña debe refrescar.
 * Toma el lock si no hay o si venció (dueño muerto); si otra pestaña lo
 * tiene vigente, devuelve false para no provocar un REUSO en el backend.
 */
export function tryAcquireRefreshLock(store: LockStore, now: number): boolean {
	let raw: string | null = null;
	try {
		raw = store.getItem(REFRESH_LOCK_KEY);
	} catch {
		return true;
	}
	if (raw !== null) {
		const taken = Number(raw);
		if (Number.isFinite(taken) && now - taken < REFRESH_LOCK_TTL_MS) return false;
	}
	try {
		store.setItem(REFRESH_LOCK_KEY, String(now));
	} catch {
		// Sin storage igual se intenta (peor es dejar la app colgada).
	}
	return true;
}

/** Libera el lock (best-effort, nunca lanza). */
export function releaseRefreshLock(store: LockStore): void {
	try {
		store.removeItem(REFRESH_LOCK_KEY);
	} catch {
		// Nada que hacer: el TTL lo libera solo.
	}
}

/**
 * ¿Corresponde intentar el refresh? Solo una vez por llamada original y
 * nunca para login/register/refresh (evita recursión).
 */
export function shouldAttemptRefresh(path: string, alreadyRetried: boolean): boolean {
	if (alreadyRetried) return false;
	return path !== '/login' && path !== '/register' && path !== '/auth/refresh';
}
