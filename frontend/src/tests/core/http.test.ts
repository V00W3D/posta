/**
 * Tests de `core/http` con fetch mockeado: unwrap de `{data}`, 204,
 * errores tipados, fallo de red, query params y headers de auth.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, http } from '$lib/core/http';

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' }
	});
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('http.get', () => {
	it('desenvuelve `{data}`', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ data: [1, 2] })));
		expect(await http.get<number[]>('/x')).toEqual([1, 2]);
	});

	it('devuelve el body tal cual si no hay `data`', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ ok: true })));
		expect(await http.get<{ ok: boolean }>('/x')).toEqual({ ok: true });
	});

	it('resuelve undefined en 204', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
		expect(await http.del<void>('/x')).toBeUndefined();
	});

	it('serializa query params con URLSearchParams', async () => {
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.get('/zona/verificar', { query: { lat: -26.8, lng: -65.2 } });
		const url = String(fetchMock.mock.calls[0]?.[0] ?? '');
		expect(url).toContain('lat=-26.8');
		expect(url).toContain('lng=-65.2');
	});

	it('manda X-Dev-User cuando no hay token (con VITE_DEV_USER_ID)', async () => {
		vi.stubEnv('VITE_DEV_USER_ID', 'usuario-dev-test');
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.post('/postas', { titulo: 'x' });
		const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
		const headers = init.headers as Record<string, string>;
		expect(headers['Content-Type']).toBe('application/json');
		expect(headers['X-Dev-User']).toBe('usuario-dev-test');
		expect(headers['Authorization']).toBeUndefined();
		vi.unstubAllEnvs();
	});

	it('sin VITE_DEV_USER_ID no manda identidad dev (no publica como otro)', async () => {
		vi.stubEnv('VITE_DEV_USER_ID', '');
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.post('/postas', { titulo: 'x' });
		const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
		const headers = init.headers as Record<string, string>;
		expect(headers['X-Dev-User']).toBeUndefined();
		vi.unstubAllEnvs();
	});
	it('normaliza el leading slash del path', async () => {
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.get('postas');
		const url = String(fetchMock.mock.calls[0]?.[0] ?? '');
		expect(url.endsWith('/postas')).toBe(true);
	});
});

describe('ApiError', () => {
	it('parsea `{error: {message, code}}`', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ error: { message: 'Mal', code: 'VALIDATION' } }, 400))
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect((err as ApiError).message).toBe('Mal');
		expect((err as ApiError).status).toBe(400);
		expect((err as ApiError).code).toBe('VALIDATION');
	});

	it('parsea `{error: string}`', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Roto' }, 500)));
		const err = await http.get('/x').catch((e: unknown) => e);
		expect((err as ApiError).message).toBe('Roto');
		expect((err as ApiError).status).toBe(500);
	});

	it('falla de red → status 0', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new TypeError('fetch failed');
			})
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect((err as ApiError).status).toBe(0);
	});

	it('corta un fetch colgado con timeout de 30s (status 0)', async () => {
		const timeoutReal = AbortSignal.timeout;
		vi.spyOn(AbortSignal, 'timeout').mockImplementation(((ms: number) => {
			expect(ms).toBe(30_000);
			return timeoutReal.call(AbortSignal, 20);
		}) as typeof AbortSignal.timeout);
		// Fetch que nunca resuelve pero respeta la señal.
		vi.stubGlobal(
			'fetch',
			vi.fn(
				(_url: unknown, init?: RequestInit) =>
					new Promise<never>((_, rej) => {
						init?.signal?.addEventListener('abort', () =>
							rej(new DOMException('Timeout', 'TimeoutError'))
						);
					})
			)
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect((err as ApiError).status).toBe(0);
		vi.restoreAllMocks();
	});

	it('la señal del llamador también aborta (se combina con el timeout)', async () => {
		const ctrl = new AbortController();
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.get('/x', { signal: ctrl.signal });
		const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
		const combinada = init.signal as AbortSignal;
		expect(combinada).toBeInstanceOf(AbortSignal);
		ctrl.abort();
		expect(combinada.aborted).toBe(true);
	});
});
