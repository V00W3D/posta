// TYPE: Functional
// ROLE: Suite CA de INFRA-13 (salud y métricas).
// RESPONSIBILITY: Verificar liveness, readiness 503 sin DB y métricas internas.
// MAIN OPERATION: Tres pruebas CA contra app real y estadoReadiness con DB caída.

import { describe, test, expect } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { estadoReadiness } from '../src/modules/health/services/salud.ts';
import { env } from '../src/config/env.ts';
import { closePool } from '../src/config/pgsql.ts';
import { limpiarMetricas } from '../src/config/metricas.ts';

const app = createApp();

describe('INFRA-13 salud y métricas', () => {
	test('CA-INFRA-13-01: /lista devuelve 503 sin base de datos', async () => {
		const urlBuena = env.PG_URL;
		await closePool();
		(env as { PG_URL: string }).PG_URL = 'postgres://nulo:nulo@127.0.0.1:59999/nulo';
		try {
			const { status, cuerpo } = await estadoReadiness();
			expect(status).toBe(503);
			expect((cuerpo as { status: string }).status).toBe('degraded');
			expect((cuerpo as { db: { status: string } }).db.status).toBe('error');
			const res = await app.request('/lista');
			expect(res.status).toBe(503);
			expect(res.headers.get('cache-control')).toBe('no-store');
		} finally {
			(env as { PG_URL: string }).PG_URL = urlBuena;
			await closePool();
		}
	});

	test('GET / liveness: 200 sin tocar la DB', async () => {
		const res = await app.request('/');
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.status).toBe('ok');
		expect(body.db).toBeUndefined();
	});

	test('GET /metricas: solo red interna, trae ruta×estado, latencia, 5xx y pool', async () => {
		limpiarMetricas();
		await app.request('/');
		const ok = await app.request('/metricas');
		expect(ok.status).toBe(200);
		const snap = await ok.json();
		expect(snap.total).toBeGreaterThanOrEqual(1);
		expect(snap.pool.max).toBeGreaterThan(0);
		expect(typeof snap.tasa5xx).toBe('number');
		expect(snap.alertas).toBeDefined();
		const externa = await app.request('/metricas', {
			headers: { 'x-forwarded-for': '203.0.113.9' }
		});
		expect(externa.status).toBe(403);
	});
});
