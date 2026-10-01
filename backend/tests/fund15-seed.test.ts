// TYPE: Functional
// ROLE: Tests de aceptación FUND-15 (semilla de catálogos idempotente y funcional).
// RESPONSIBILITY: Probar CA-FUND-15-01 (seed 2× mismos datos) y CA-FUND-15-02 (base sembrada permite register + publicar).
// MAIN OPERATION: bun test tests/fund15-seed.test.ts con TEST_PG_DB=posta_test.
import { describe, expect, test } from 'bun:test';
import postgres from 'postgres';
import { env } from '../src/config/env.ts';
import { seed } from '../src/scripts/seed.ts';
import { HAS_DB, loguear, registrar, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

async function foto(): Promise<Record<string, string>> {
	const tablas = ['roles', 'sexes', 'categorias', 'zones', 'plantillas'] as const;
	const sql = postgres(env.PG_URL, { max: 1 });
	try {
		const f: Record<string, string> = {};
		for (const t of tablas) {
			const filas = await sql.unsafe(`SELECT * FROM ${t} ORDER BY 1, 2, 3`);
			f[t] = JSON.stringify(filas);
		}
		return f;
	} finally {
		await sql.end();
	}
}

describe('FUND-15 semilla de catálogos', () => {
	gate('CA-FUND-15-01: correr db:seed dos veces deja los mismos datos', async () => {
		const sql = postgres(env.PG_URL, { max: 1 });
		try {
			await seed(sql);
		} finally {
			await sql.end();
		}
		const antes = await foto();
		const sql2 = postgres(env.PG_URL, { max: 1 });
		try {
			await seed(sql2);
		} finally {
			await sql2.end();
		}
		const despues = await foto();
		expect(despues).toEqual(antes);
		// Catálogos completos: roles, sexos, categorías (7), plantillas por categoría, zonas (10 con SMT).
		const n = JSON.parse(despues.roles as string) as unknown[];
		expect(n.length).toBeGreaterThanOrEqual(2);
		const cats = JSON.parse(despues.categorias as string) as unknown[];
		expect(cats.length).toBeGreaterThanOrEqual(7);
		const zonas = JSON.parse(despues.zones as string) as Array<{ code: string }>;
		expect(zonas.some((z) => z.code === 'SMT')).toBe(true);
		// NOTA: device_types no existe: se eliminó en migración 0010
		// (ip/user_agent viven en tokens); la card lo nombra pero sembrar
		// esa tabla sería drift. No se crea ni se siembra.
		const plantas = JSON.parse(despues.plantillas as string) as unknown[];
		expect(plantas.length).toBeGreaterThanOrEqual(7);
	});

	gate('CA-FUND-15-02: base sembrada permite registrar un usuario y publicar una posta', async () => {
		const sql = postgres(env.PG_URL, { max: 1 });
		try {
			await seed(sql);
		} finally {
			await sql.end();
		}
		const u = `f15_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const r = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta semilla ${sufijo()}` })
		});
		expect(r.status).toBe(201);
		expect((r.body as { id: string }).id).toBeTruthy();
	});
});
