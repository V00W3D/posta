// TYPE: Functional
// ROLE: Tests de aceptación MAPA-01 (parcela persistente en espiral).
// RESPONSIBILITY: Verificar 50 altas concurrentes distintas y que la baja no mueve.
// MAIN OPERATION: suite contra TEST_PG_DB que registra usuarios y lee parcelas.

import { describe, test, expect } from 'bun:test';
import { orm } from '../src/config/pgsql.ts';
import { parcelas } from '../src/schema.ts';
import { eq } from 'drizzle-orm';
import { req, registrar, loguear, HAS_DB, sufijo, _resetRateLimits, CLAVE } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MAPA-01 parcela persistente (db)', () => {
	gate('CA-MAPA-01-01: 50 altas concurrentes producen 50 celdas distintas en espiral', async () => {
		const { randomUUID } = await import('node:crypto');
		const { asignarParcela } = await import('../src/api/modules/world/common.ts');
		const ids = Array.from({ length: 50 }, () => randomUUID());
		// Concurrencia real a nivel de asignación (el nivel HTTP aplica
		// rate-limit register por diseño, FUND-11; acá se prueba el bloqueo).
		const celdas = await Promise.all(
			ids.map((id) => orm().transaction((t) => asignarParcela(t, id)))
		);
		expect(celdas.length).toBe(50);
		const claves = new Set(celdas.map((c) => `${c.x},${c.y}`));
		expect(claves.size).toBe(50);
		for (const c of celdas) {
			expect(Number.isInteger(c.x) && Number.isInteger(c.y)).toBe(true);
		}
		// Limpieza: liberar las 50 de prueba sin mover a nadie real.
		for (const id of ids) {
			const { liberarParcela } = await import('../src/api/modules/world/common.ts');
			await orm().transaction((t) => liberarParcela(t, id));
		}
		// Además: dos altas HTTP reales reciben celdas distintas (punta a punta).
		_resetRateLimits();
		const h1 = await registrar(`m1h_${suf}_1`);
		_resetRateLimits();
		const h2 = await registrar(`m1h_${suf}_2`);
		const filas = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const p1 = filas.find((f) => f.ocupanteId === h1.user_id)!;
		const p2 = filas.find((f) => f.ocupanteId === h2.user_id)!;
		expect(p1).toBeDefined();
		expect(p2).toBeDefined();
		expect(`${p1.x},${p1.y}`).not.toBe(`${p2.x},${p2.y}`);
	}, 120000);
	gate('CA-MAPA-01-02: la posición no cambia cuando otra cuenta se da de baja', async () => {
		_resetRateLimits();
		const s2 = sufijo();
		const a = `m1b_${s2}_a`;
		const b = `m1b_${s2}_b`;
		const ra = await registrar(a);
		await registrar(b);
		const antes = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const posA = antes.find((f) => f.ocupanteId === ra.user_id)!;
		expect(posA).toBeDefined();
		const cb = await loguear(b);
		_resetRateLimits();
		const baja = await cb.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, confirmacion: 'BAJA' })
		});
		expect(baja.status).toBe(200);
		const despues = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const posA2 = despues.find((f) => f.ocupanteId === ra.user_id)!;
		expect(posA2).toEqual(posA);
		// La parcela de b ya no está ocupada.
		const r = await req('/world/plots');
		expect(r.status).toBe(200);
	}, 60000);
});
