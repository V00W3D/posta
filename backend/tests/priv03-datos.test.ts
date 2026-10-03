// PRIV-03: descargar mis datos con contraseña, enlace 24 h de un solo usuario, 1/día.
// Solo contra TEST_PG_DB=posta_test (skip documentado sin ella).
import { describe, test, expect } from 'bun:test';
import { registrar, loguear, postaDe, sufijo, HAS_DB } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

const sinSecretos = (v: unknown): boolean => {	if (Array.isArray(v)) return v.every(sinSecretos);
	if (v && typeof v === 'object') {
		for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
			if (/(pass_hash|token_hash|^pass$|token)/i.test(k)) return false;
			if (!sinSecretos(val)) return false;
		}
	}
	return true;
}

describe('PRIV-03 datos propios (db)', () => {
	gate('pedir con clave, descargar el JSON sin secretos y 429 el segundo pedido', async () => {
		const u = `datos_${sufijo()}`;
		const { password } = await registrar(u);
		const c = await loguear(u);
		await postaDe(c);

		const pedido = await c.llamar('/me/datos', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password })
		});
		expect(pedido.status).toBe(200);
		const url = (pedido.body as { descarga_url: string }).descarga_url;
		expect(url.startsWith('/me/datos?token=')).toBe(true);

		const descarga = await c.llamar(url);
		expect(descarga.status).toBe(200);
		const datos = descarga.body as Record<string, unknown>;
		for (const clave of ['perfil', 'atributos', 'postas', 'mensajes_propios', 'vinculos', 'guardados']) {
			expect(datos).toHaveProperty(clave);
		}
		expect((datos.postas as unknown[]).length).toBeGreaterThanOrEqual(1);
		expect(JSON.stringify(datos)).not.toContain(password);
		expect(sinSecretos(datos)).toBe(true);

		const segundo = await c.llamar('/me/datos', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password })
		});
		expect(segundo.status).toBe(429);
		expect(segundo.headers.get('retry-after')).not.toBeNull();
	});

	gate('clave incorrecta da 403 y el enlace ajeno da 404', async () => {
		const a = `datosA_${sufijo()}`;
		const b = `datosB_${sufijo()}`;
		const regA = await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);

		const mal = await ca.llamar('/me/datos', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Otra1234!' })
		});
		expect(mal.status).toBe(403);

		const pedido = await ca.llamar('/me/datos', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: regA.password })
		});
		expect(pedido.status).toBe(200);
		const url = (pedido.body as { descarga_url: string }).descarga_url;

		const ajeno = await cb.llamar(url);
		expect(ajeno.status).toBe(404);

		const { req } = await import('./helpers.ts');
		const anon = await req(url);
		expect(anon.status).toBe(401);
	});
});
