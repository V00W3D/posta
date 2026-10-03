// PRIV-05: exportar mis datos por las rutas canónicas POST /me/exportar +
// GET /me/exportar/:id: JSON sin secretos ni datos ajenos, enlace de un solo
// uso, aviso de listo y 429 ante el segundo pedido del día.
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

describe('PRIV-05 exportar mis datos (db)', () => {
	gate('CA-PRIV-05-01: la copia no trae pass_hash, token_hash ni datos de otra cuenta', async () => {
		const a = `expA_${sufijo()}`;
		const b = `expB_${sufijo()}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		await postaDe(ca);
		await postaDe(cb);

		const pedido = await ca.llamar('/me/exportar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!' })
		});
		expect(pedido.status).toBe(200);
		const url = (pedido.body as { descarga_url: string }).descarga_url;
		expect(url.startsWith('/me/datos?token=')).toBe(true);
		const token = new URL(url, 'http://x').searchParams.get('token');
		expect(token).toBeTruthy();

		const descarga = await ca.llamar(`/me/exportar/${token}`);
		expect(descarga.status).toBe(200);
		const datos = descarga.body as Record<string, unknown>;
		expect(sinSecretos(datos)).toBe(true);
		expect(JSON.stringify(datos)).not.toContain(b);
		expect(JSON.stringify(datos)).not.toContain('Clave1234!');

		// Un solo uso: la segunda descarga del mismo enlace da 404.
		const reuso = await ca.llamar(`/me/exportar/${token}`);
		expect(reuso.status).toBe(404);

		// Aviso de lista en la bandeja propia.
		const avisos = await ca.llamar('/notificaciones');
		expect(avisos.status).toBe(200);
		const lista = avisos.body as { tipo: string }[];
		expect(lista.some((n) => n.tipo === 'datos_listos')).toBe(true);
	});

	gate('CA-PRIV-05-02: un segundo pedido el mismo día da 429', async () => {
		const u = `exp429_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);

		const primero = await c.llamar('/me/exportar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!' })
		});
		expect(primero.status).toBe(200);

		const segundo = await c.llamar('/me/exportar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!' })
		});
		expect(segundo.status).toBe(429);
		expect(segundo.headers.get('retry-after')).not.toBeNull();

		const mal = await c.llamar('/me/exportar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Otra1234!' })
		});
		expect(mal.status).toBe(403);
	});
});
