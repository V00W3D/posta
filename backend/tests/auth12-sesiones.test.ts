// CA-AUTH-12-01 contra DB real: agrupa por familia, marca la actual e IP aproximada.
// TYPE: Functional — tests de aceptación AUTH-12 (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, req, registrar, loguear, CLAVE, cookieDe, _resetRateLimits } from './helpers.ts';
import { aproximarIp } from '../src/modules/auth/services/sesiones.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-12 listar sesiones (db)', () => {
	gate('CA-AUTH-12-01 agrupa por familia, marca la actual e IP nunca completa', async () => {
		const u = `s12${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c1 = await loguear(u);
		_resetRateLimits();
		const r2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'user-agent': 'OtroNavegador/1.0', 'x-forwarded-for': '203.0.113.77' },
			body: JSON.stringify({ identifier: u, password: CLAVE })
		});
		expect(r2.status).toBe(200);
		const r = await c1.llamar('/me/sesiones');
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ family_id: string; actual: boolean; dispositivo: string; navegador: string; ip: string | null; last_seen_at: string }>;
		expect(lista.length).toBeGreaterThanOrEqual(2);
		// Una familia por id, una sola actual.
		expect(new Set(lista.map((s) => s.family_id)).size).toBe(lista.length);
		expect(lista.filter((s) => s.actual).length).toBe(1);
		for (const s of lista) {
			expect(typeof s.dispositivo).toBe('string');
			expect(typeof s.navegador).toBe('string');
			expect(typeof s.last_seen_at).toBe('string');
			if (s.ip) expect(s.ip.endsWith('.0') || s.ip.endsWith('::')).toBe(true);
		}
		// La sesión con IP real completa no se expone tal cual.
		expect(lista.some((s) => s.ip === '203.0.113.77')).toBe(false);
		// La otra familia quedó revocada al cerrar demás (sanity, cookie r2 válida antes).
		const otra = await req('/auth/me', { headers: { cookie: cookieDe(r2) } });
		expect(otra.status).toBe(200);
	});

	gate('aproximarIp enmascara sin exponer la completa', () => {
		expect(aproximarIp('203.0.113.77')).toBe('203.0.113.0');
		expect(aproximarIp(null)).toBe(null);
		expect(aproximarIp('no-es-ip')).toBe(null);
	});
});
