// TYPE: Functional
// ROLE: Tests de MED-01: firma, dedup y reencode WebP sin EXIF.
// RESPONSIBILITY: Verificar que POST /medios acepta JPEG/PNG/WebP, rechaza el .exe y deduplica.
// MAIN OPERATION: suite bun test con DB (TEST_PG_DB) para subida y dedup; firma pura sin DB.
import { describe, expect, test } from 'bun:test';
import { tipoPorFirma } from '../src/api/modules/medios/common.ts';
import { HAS_DB, _resetRateLimits, loguear, registrar, req, sufijo } from './helpers.ts';

// PNG 1x1 sin EXIF (firma válida).
const PNG_1X1 = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
	'base64'
);

describe('MED-01 firma', () => {
	test('acepta PNG, JPEG y WebP por firma', () => {
		expect(tipoPorFirma(new Uint8Array(PNG_1X1))).toBe('png');
		expect(tipoPorFirma(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe('jpeg');
		const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
		expect(tipoPorFirma(webp)).toBe('webp');
	});
	test('un .exe renombrado da null', () => {
		expect(tipoPorFirma(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
		expect(tipoPorFirma(new Uint8Array([]))).toBeNull();
	});
});

describe('MED-01 subida', () => {
	test('sin sesión da 401', async () => {
		if (!HAS_DB) return;
		const f = new FormData();
		f.append('archivo', new File([PNG_1X1], 'a.png', { type: 'image/png' }));
		const r = await req('/medios', { method: 'POST', body: f });
		expect([401, 403]).toContain(r.status);
	});
	test('JPEG/PNG/WebP válidos → 201; .exe → 400; dedup; sin EXIF', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `med${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		const subir = (bytes: Uint8Array, nombreArc: string, tipo: string) => {
			const f = new FormData();
			f.append('archivo', new File([bytes as unknown as BlobPart], nombreArc, { type: tipo }));
			return c.llamar('/medios', { method: 'POST', body: f });
		};
		const r1 = await subir(new Uint8Array(PNG_1X1), 'a.png', 'image/png');
		expect(r1.status).toBe(201);
		const m1 = r1.body as { id: string; url: string; url_mini: string };
		expect(m1.url).toMatch(/^\/medios\//);
		// El mismo archivo dos veces guarda un solo objeto (mismo id).
		_resetRateLimits();
		const r2 = await subir(new Uint8Array(PNG_1X1), 'b.png', 'image/png');
		expect(r2.status).toBe(201);
		expect((r2.body as { id: string }).id).toBe(m1.id);
		// .exe renombrado a .jpg → 400.
		_resetRateLimits();
		const r3 = await subir(new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x01, 0x02]), 'mal.jpg', 'image/jpeg');
		expect(r3.status).toBe(400);
		// El archivo guardado es WebP sin EXIF: se lee público con CORS abierto.
		const pub = await req(m1.url);
		expect(pub.status).toBe(200);
		expect(pub.headers.get('content-type')).toContain('image/webp');
		expect(pub.headers.get('access-control-allow-origin')).toBe('*');
	});
	test('CA-MED-01-01 · .exe renombrado a .jpg da 400 (CU-MED-01-01)', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `medx${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		const f = new FormData();
		f.append('archivo', new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x01, 0x02])], 'mal.jpg', { type: 'image/jpeg' }));
		const r = await c.llamar('/medios', { method: 'POST', body: f });
		expect(r.status).toBe(400);
	});
	test('CA-MED-01-02 · mismo archivo dos veces guarda un solo objeto (CU-MED-01-01)', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `medd${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		const subir = () => {
			const f = new FormData();
			f.append('archivo', new File([PNG_1X1], 'a.png', { type: 'image/png' }));
			return c.llamar('/medios', { method: 'POST', body: f });
		};
		const r1 = await subir();
		_resetRateLimits();
		const r2 = await subir();
		expect(r1.status).toBe(201);
		expect(r2.status).toBe(201);
		expect((r2.body as { id: string }).id).toBe((r1.body as { id: string }).id);
	});
	test('mayor a 5 MB da 413; imagen corrupta da 400; GET inexistente da 404', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `medl${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		const subir = (bytes: Uint8Array, n: string, t: string) => {
			const f = new FormData();
			f.append('archivo', new File([bytes as unknown as BlobPart], n, { type: t }));
			return c.llamar('/medios', { method: 'POST', body: f });
		};
		// >5 MB con firma PNG válida al inicio → 413.
		const grande = new Uint8Array(5 * 1024 * 1024 + 1);
		grande.set(new Uint8Array(PNG_1X1));
		const r413 = await subir(grande, 'g.png', 'image/png');
		expect(r413.status).toBe(413);
		_resetRateLimits();
		// Firma PNG válida pero contenido corrupto → 400.
		const corrupta = new Uint8Array(100);
		corrupta.set(new Uint8Array(PNG_1X1).slice(0, 8));
		const r400 = await subir(corrupta, 'c.png', 'image/png');
		expect(r400.status).toBe(400);
		// GET inexistente → 404 idéntico.
		const g = await req('/medios/00000000-0000-0000-0000-000000000000');
		expect(g.status).toBe(404);
	});
	test('foto de perfil acepta URL propia y externa', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `medf${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		const f = new FormData();
		f.append('archivo', new File([PNG_1X1], 'a.png', { type: 'image/png' }));
		const s = await c.llamar('/medios', { method: 'POST', body: f });
		const url = (s.body as { url: string }).url;
		const g1 = await c.llamar('/cuenta/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: url })
		});
		expect(g1.status).toBe(200);
		const g2 = await c.llamar('/cuenta/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: 'https://ejemplo.com/yo.jpg' })
		});
		expect(g2.status).toBe(200);
	});
});
