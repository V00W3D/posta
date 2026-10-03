/**
 * Tests de `core/http` con fetch mockeado: unwrap de `{data}`, 204,
 * errores tipados, fallo de red, query params y headers de auth.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { esApiError, esReintentableTransitorio, http, retardoReintento429 } from '$lib/core/http';
import type { ApiError } from '$lib/core/http';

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
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ data: [1, 2] }))
		);
		expect(await http.get<number[]>('/x')).toEqual([1, 2]);
	});

	it('devuelve el body tal cual si no hay `data`', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ ok: true }))
		);
		expect(await http.get<{ ok: boolean }>('/x')).toEqual({ ok: true });
	});

	it('resuelve undefined en 204', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response(null, { status: 204 }))
		);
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

	it('no manda bypass por header sin token (solo Bearer)', async () => {
		vi.stubEnv('VITE_DEV_USER_ID', 'usuario-dev-test');
		const fetchMock = vi.fn(async (..._args: unknown[]) => jsonResponse({ data: null }));
		vi.stubGlobal('fetch', fetchMock);
		await http.post('/postas', { titulo: 'x' });
		const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
		const headers = init.headers as Record<string, string>;
		expect(headers['Content-Type']).toBe('application/json');
		expect(headers['X-Dev-User']).toBeUndefined();
		expect(headers['Authorization']).toBeUndefined();
		vi.unstubAllEnvs();
	});

	it('sin login no manda identidad dev (no publica como otro)', async () => {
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

describe('reintento transitorio GET (R15/R16)', () => {
	it('esReintentableTransitorio: solo GET ante red o 503', () => {
		expect(esReintentableTransitorio('GET', 0)).toBe(true);
		expect(esReintentableTransitorio('GET', null)).toBe(true);
		expect(esReintentableTransitorio('GET', 503)).toBe(true);
		expect(esReintentableTransitorio('GET', 429)).toBe(false);
		expect(esReintentableTransitorio('GET', 400)).toBe(false);
		expect(esReintentableTransitorio('GET', 500)).toBe(false);
		expect(esReintentableTransitorio('POST', 503)).toBe(false);
		expect(esReintentableTransitorio('POST', 0)).toBe(false);
		expect(esReintentableTransitorio('PATCH', 503)).toBe(false);
		expect(esReintentableTransitorio('DELETE', 0)).toBe(false);
	});

	it('retardoReintento429: respeta Retry-After en segundos', () => {
		expect(retardoReintento429('2')).toBe(2000);
		expect(retardoReintento429('0')).toBe(0);
	});

	it('retardoReintento429: sin header no hay reintento', () => {
		expect(retardoReintento429(null)).toBeNull();
		expect(retardoReintento429('')).toBeNull();
		expect(retardoReintento429('no-es-tiempo')).toBeNull();
	});

	it('GET reintenta UNA vez ante fallo de red y resuelve', async () => {
		let llamadas = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				llamadas += 1;
				if (llamadas === 1) throw new TypeError('fetch failed');
				return jsonResponse({ data: 'ok' });
			})
		);
		expect(await http.get<string>('/x')).toBe('ok');
		expect(llamadas).toBe(2);
	});

	it('GET reintenta UNA vez ante 503', async () => {
		let llamadas = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				llamadas += 1;
				if (llamadas === 1) return jsonResponse({ error: 'Lleno' }, 503);
				return jsonResponse({ data: 'ok' });
			})
		);
		expect(await http.get<string>('/x')).toBe('ok');
		expect(llamadas).toBe(2);
	});

	it('GET ante 429 con Retry-After: 0 reintenta una vez', async () => {
		let llamadas = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				llamadas += 1;
				if (llamadas === 1)
					return new Response(JSON.stringify({ error: 'Lento' }), {
						status: 429,
						headers: { 'Content-Type': 'application/json', 'Retry-After': '0' }
					});
				return jsonResponse({ data: 'ok' });
			})
		);
		expect(await http.get<string>('/x')).toBe('ok');
		expect(llamadas).toBe(2);
	});

	it('GET ante 429 sin Retry-After no reintenta', async () => {
		const fetchMock = vi.fn(async () => jsonResponse({ error: 'Lento' }, 429));
		vi.stubGlobal('fetch', fetchMock);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect((err as ApiError).status).toBe(429);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('POST ante fallo de red no reintenta', async () => {
		const fetchMock = vi.fn(async () => {
			throw new TypeError('fetch failed');
		});
		vi.stubGlobal('fetch', fetchMock);
		const err = await http.post('/x', {}).catch((e: unknown) => e);
		expect((err as ApiError).status).toBe(0);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('POST ante 503 no reintenta', async () => {
		const fetchMock = vi.fn(async () => jsonResponse({ error: 'Lleno' }, 503));
		vi.stubGlobal('fetch', fetchMock);
		const err = await http.post('/x', {}).catch((e: unknown) => e);
		expect((err as ApiError).status).toBe(503);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('GET ante 400 no reintenta', async () => {
		const fetchMock = vi.fn(async () => jsonResponse({ error: 'Mal' }, 400));
		vi.stubGlobal('fetch', fetchMock);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect((err as ApiError).status).toBe(400);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});

describe('ApiError', () => {
	it('parsea `{error: {message, code}}`', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ error: { message: 'Mal', code: 'VALIDATION' } }, 400))
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect(esApiError(err)).toBe(true);
		expect((err as ApiError).message).toBe('Mal');
		expect((err as ApiError).status).toBe(400);
		expect((err as ApiError).code).toBe('VALIDATION');
	});

	it('parsea `{error: string}`', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ error: 'Roto' }, 500))
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect((err as ApiError).message).toBe('Roto');
		expect((err as ApiError).status).toBe(500);
	});

	it('captura `x-request-id` en el error', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async () =>
					new Response(JSON.stringify({ error: { message: 'Mal', code: 'VALIDATION' } }), {
						status: 400,
						headers: { 'Content-Type': 'application/json', 'x-request-id': 'abc-123' }
					})
			)
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect((err as ApiError).requestId).toBe('abc-123');
	});

	it('falla de red → status 0', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new TypeError('fetch failed');
			})
		);
		const err = await http.get('/x').catch((e: unknown) => e);
		expect(esApiError(err)).toBe(true);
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
		expect(esApiError(err)).toBe(true);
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
