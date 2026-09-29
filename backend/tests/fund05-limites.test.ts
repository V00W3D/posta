// Rate-limit por políticas FUND-05: exceder → 429 con Retry-After y cuerpo uniforme.
// TYPE: Functional — tests HTTP del middleware limitar() contra la app real.
import { describe, test, expect } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { POLITICAS, _resetRateLimits } from '../src/modules/auth/services/limites.ts';

const ORIGIN = 'http://localhost:1420';

describe('FUND-05 limitar()', () => {
	test('excedida la política register: 429 con Retry-After y cuerpo uniforme', async () => {
		_resetRateLimits();
		const app = createApp();
		const ip = `10.9.5.${Math.floor(Math.random() * 200) + 10}`;
		let res: Response | null = null;
		for (let i = 0; i < POLITICAS.register.max + 1; i++) {
			res = await app.request('/register', {
				method: 'POST',
				headers: { origin: ORIGIN, 'x-forwarded-for': ip, 'content-type': 'application/json' },
				body: JSON.stringify({})
			});
		}
		expect(res!.status).toBe(429);
		expect(res!.headers.get('Retry-After')).not.toBeNull();
		const cuerpo = (await res!.json()) as { error: { code: string; message: string } };
		expect(cuerpo.error.code).toBe('TOO_MANY_REQUESTS');
		expect(typeof cuerpo.error.message).toBe('string');
	});
	test('otra IP conserva su cupo (el conteo es por IP)', async () => {
		_resetRateLimits();
		const app = createApp();
		const ipA = `10.9.6.${Math.floor(Math.random() * 200) + 10}`;
		for (let i = 0; i < POLITICAS.register.max + 1; i++) {
			await app.request('/register', {
				method: 'POST',
				headers: { origin: ORIGIN, 'x-forwarded-for': ipA, 'content-type': 'application/json' },
				body: JSON.stringify({})
			});
		}
		const res = await app.request('/register', {
			method: 'POST',
			headers: { origin: ORIGIN, 'x-forwarded-for': '10.9.7.77', 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(res.status).not.toBe(429);
	});
});
