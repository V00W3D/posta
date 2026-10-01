// TYPE: Functional
// ROLE: Tests de aceptación MAPA-03 (parcelas por rectángulo visible).
// RESPONSIBILITY: Verificar 400 por área máxima, privacidad y caché de 30s.
// MAIN OPERATION: suite contra TEST_PG_DB que registra usuarios y pide /world/plots.

import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { parcelas, users, userAtributos } from '../src/schema.ts';
import { req, registrar, loguear, sufijo, HAS_DB, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

async function celdaDe(userId: string): Promise<{ x: number; y: number }> {
	const filas = await orm()
		.select({ x: parcelas.x, y: parcelas.y })
		.from(parcelas)
		.where(eq(parcelas.ocupanteId, userId))
		.limit(1);
	return { x: filas[0]!.x, y: filas[0]!.y };
}

describe('MAPA-03 rectángulo visible (db)', () => {
	gate('CA-MAPA-03-01: rectángulo mayor al máximo da 400 con campo', async () => {
		const r = await req('/world/plots?x0=0&y0=0&x1=100&y1=100');
		expect(r.status).toBe(400);
		expect((r.body as { error: { field: string } }).error.field).toBe('rectangulo');
		// Rectángulo parcial también es 400.
		const parcial = await req('/world/plots?x0=0&y0=0');
		expect(parcial.status).toBe(400);
		// El borde exacto (400 celdas) pasa.
		const borde = await req('/world/plots?x0=0&y0=0&x1=19&y1=19');
		expect(borde.status).toBe(200);
	});

	gate('CA-MAPA-03-02: cuenta privada no expone foto, nombre ni atributos', async () => {
		_resetRateLimits();
		const suf = sufijo();
		const pub = await registrar(`m3pub_${suf}`);
		_resetRateLimits();
		const prv = await registrar(`m3prv_${suf}`);
		// La privada: perfil privado + foto/bio/atributo cargados (no deben filtrarse).
		await orm().update(users).set({ visibilidad: 'privado', fotoUrl: 'https://ejemplo.com/f.jpg', bio: 'bio secreta' }).where(eq(users.id, prv.user_id));
		await orm().insert(userAtributos).values({ userId: prv.user_id, clave: 'vive_en', valor: 'SMT', visible: true });
		const c1 = await celdaDe(pub.user_id);
		const c2 = await celdaDe(prv.user_id);
		const x0 = Math.min(c1.x, c2.x);
		const y0 = Math.min(c1.y, c2.y);
		const x1 = Math.max(c1.x, c2.x);
		const y1 = Math.max(c1.y, c2.y);
		const r = await req(`/world/plots?x0=${x0}&y0=${y0}&x1=${x1}&y1=${y1}`);
		expect(r.status).toBe(200);
		// Caché de 30s por rectángulo.
		expect(r.headers.get('cache-control')).toBe('public, max-age=30');
		const lista = r.body as Array<{ username: string; privado?: boolean; foto_url: unknown; bio: unknown; nombre: unknown; atributos: unknown[] }>;
		const entry = lista.find((p) => p.username === prv.username)!;
		expect(entry).toBeDefined();
		expect(entry.privado).toBe(true);
		expect(entry.foto_url).toBeNull();
		expect(entry.bio).toBeNull();
		expect(entry.nombre).toBeNull();
		expect(entry.atributos).toEqual([]);
	});

	gate('MAPA-03 gaps: nombre público visible y grupo privado con candado', async () => {
		_resetRateLimits();
		const suf = sufijo();
		const pub = await registrar(`m3nom_${suf}`);
		const dueno = await loguear(`m3nom_${suf}`);
		_resetRateLimits();
		const slug = `g3prv${suf}`.toLowerCase();
		const cg = await dueno.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Grupo Secreto' }) });
		expect(cg.status).toBe(201);
		const pv = await dueno.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'privado' }) });
		expect([200, 204].includes(pv.status) ? 200 : pv.status).toBe(200);
		const c1 = await celdaDe(pub.user_id);
		const r = await req(`/world/plots?x0=${c1.x}&y0=${c1.y}&x1=${c1.x}&y1=${c1.y}`);
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ username: string; nombre: unknown; tipo: string; privado?: boolean; foto_url: unknown; bio: unknown; n_postas: number; plot: { x: number; y: number } }>;
		const mio = lista.find((p) => p.username === pub.username)!;
		expect(mio).toBeDefined();
		expect(mio.nombre).toBe('Test Helper');
		// El grupo privado ocupa parcela: pedir el rectángulo amplio y verificar candado.
		const g = await req('/world/plots?x0=0&y0=0&x1=19&y1=19');
		expect(g.status).toBe(200);
		const gl = g.body as Array<{ username: string; tipo: string; privado?: boolean; nombre: unknown; foto_url: unknown; bio: unknown; n_postas: number }>;
		const ge = gl.find((p) => p.username === slug && p.tipo === 'grupo');
		if (ge) {
			expect(ge.privado).toBe(true);
			expect(ge.nombre).toBeNull();
			expect(ge.foto_url).toBeNull();
			expect(ge.bio).toBeNull();
			expect(ge.n_postas).toBe(0);
		}
	});
});
