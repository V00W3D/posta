/**
 * Tests de `core/refresh-coord`: lock entre pestañas (una sola refresca),
 * TTL de 10s ante dueño muerto y reintento único (nunca en login/register/refresh).
 */
import { describe, expect, it } from 'vitest';

import {
	REFRESH_LOCK_TTL_MS,
	releaseRefreshLock,
	shouldAttemptRefresh,
	tryAcquireRefreshLock,
	type LockStore
} from '$lib/core/refresh-coord';

function memoria(inicial: Record<string, string> = {}): LockStore {
	const m = new Map(Object.entries(inicial));
	return {
		getItem: (k) => m.get(k) ?? null,
		setItem: (k, v) => void m.set(k, v),
		removeItem: (k) => void m.delete(k)
	};
}

describe('tryAcquireRefreshLock', () => {
	it('sin lock, lo toma', () => {
		const s = memoria();
		expect(tryAcquireRefreshLock(s, 1000)).toBe(true);
		expect(s.getItem('posta-refresh-lock')).toBe('1000');
	});

	it('con lock vigente, la segunda pestaña no refresca (evita REUSO)', () => {
		const s = memoria();
		expect(tryAcquireRefreshLock(s, 1000)).toBe(true);
		expect(tryAcquireRefreshLock(s, 1000 + REFRESH_LOCK_TTL_MS - 1)).toBe(false);
	});

	it('con lock vencido (dueño muerto), otra pestaña lo toma', () => {
		const s = memoria();
		expect(tryAcquireRefreshLock(s, 1000)).toBe(true);
		expect(tryAcquireRefreshLock(s, 1000 + REFRESH_LOCK_TTL_MS)).toBe(true);
	});

	it('tras release, se puede tomar de nuevo', () => {
		const s = memoria();
		expect(tryAcquireRefreshLock(s, 1000)).toBe(true);
		releaseRefreshLock(s);
		expect(tryAcquireRefreshLock(s, 2000)).toBe(true);
	});

	it('valor corrupto no bloquea (se pisa)', () => {
		const s = memoria({ 'posta-refresh-lock': 'basura' });
		expect(tryAcquireRefreshLock(s, 1000)).toBe(true);
	});
});

describe('shouldAttemptRefresh', () => {
	it('un 401 normal se reintenta una sola vez', () => {
		expect(shouldAttemptRefresh('/postas', false)).toBe(true);
		expect(shouldAttemptRefresh('/postas', true)).toBe(false);
	});

	it('nunca en login, register ni refresh (sin recursión)', () => {
		expect(shouldAttemptRefresh('/login', false)).toBe(false);
		expect(shouldAttemptRefresh('/register', false)).toBe(false);
		expect(shouldAttemptRefresh('/auth/refresh', false)).toBe(false);
	});
});
