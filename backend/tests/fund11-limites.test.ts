// Políticas de límite FUND-11: login bloquea tras N, libera pasada la ventana,
// 429 con Retry-After; las 9 políticas de la card existen con esos nombres.
// TYPE: Functional — tests de la política login y del middleware limitar().
import { describe, test, expect } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { anotar, _resetRateLimits, POLITICAS } from '../src/modules/auth/services/limites.ts';

const ORIGIN = 'http://localhost:1420';

describe('FUND-11 políticas de límite', () => {
	test('CA-FUND-11-01: login bloquea tras N intentos y libera pasada la ventana', () => {
		_resetRateLimits();
		const { max, ventanaSecs } = POLITICAS.login;
		const t0 = Date.now();
		for (let i = 0; i < max; i++) expect(anotar('login', 'fund11-juan', t0)).toBeNull();
		const espera = anotar('login', 'fund11-juan', t0);
		expect(espera).not.toBeNull();
		expect(espera!).toBeGreaterThan(0);
		expect(espera!).toBeLessThanOrEqual(ventanaSecs);
		const despues = t0 + (ventanaSecs + 1) * 1000;
		expect(anotar('login', 'fund11-juan', despues)).toBeNull();
	});
	test('CA-FUND-11-01: /login excedido responde 429 con Retry-After', async () => {
		_resetRateLimits();
		const app = createApp();
		const ip = `10.11.5.${Math.floor(Math.random() * 200) + 10}`;
		let res: Response | null = null;
		// login cuenta por identificador+ip: el body inválido comparte la ip.
		for (let i = 0; i < POLITICAS.login.max + 2; i++) {
			res = await app.request('/login', {
				method: 'POST',
				headers: { origin: ORIGIN, 'x-forwarded-for': ip, 'content-type': 'application/json' },
				body: JSON.stringify({})
			});
		}
		expect(res!.status).toBe(429);
		expect(res!.headers.get('Retry-After')).not.toBeNull();
	});
	test('las 9 políticas de la card existen con esos nombres', () => {
		for (const nombre of [
			'login',
			'register',
			'verify',
			'recovery',
			'posta_crear',
			'mapa_buscar',
			'reportar',
			'mensaje',
			'seguir'
		] as const) {
			expect(POLITICAS[nombre]).toBeDefined();
		}
	});
});
