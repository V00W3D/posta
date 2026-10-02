// TYPE: Functional
// ROLE: Tests de MED-03: interfaz Almacen en disco y lectura con CORS para el canvas.
// RESPONSIBILITY: Verificar guardar/leer/dedup del Almacen y cabeceras CORS del GET.
// MAIN OPERATION: suite bun test con DB (TEST_PG_DB) subida una vez y GET normal+mini.
import { describe, expect, test } from 'bun:test';
import { AlmacenDisco } from '../src/api/modules/medios/common.ts';
import { HAS_DB, _resetRateLimits, loguear, registrar, req, sufijo } from './helpers.ts';

const PNG_1X1 = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
	'base64'
);

describe('MED-03 almacen', () => {
	test('CA-MED-03-01 · la foto se dibuja en el canvas sin ensuciarlo (CU-MED-03-01)', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `med3${sufijo()}`;
		const u = await registrar(nombre);
		const c = await loguear(nombre);
		const f = new FormData();
		f.append('archivo', new File([PNG_1X1], 'a.png', { type: 'image/png' }));
		const s = await c.llamar('/medios', { method: 'POST', body: f });
		expect(s.status).toBe(201);
		const url = (s.body as { url: string }).url;
		// Canvas no ensuciado: CORS abierto + tipo imagen + cache inmutable, normal y mini.
		for (const u2 of [url, `${url}?t=mini`]) {
			const g = await req(u2);
			expect(g.status).toBe(200);
			expect(g.headers.get('content-type')).toContain('image/webp');
			expect(g.headers.get('access-control-allow-origin')).toBe('*');
			expect(g.headers.get('cache-control')).toContain('immutable');
		}
		// Interfaz Almacen: disco guarda (dedup) y lee lo mismo que el GET.
		expect(AlmacenDisco.nombre).toBe('disco');
		const g1 = await AlmacenDisco.guardar(new Uint8Array(PNG_1X1), u.user_id);
		expect(g1.id).toBe((s.body as { id: string }).id);
		const data = await AlmacenDisco.leer(g1.id, false);
		expect(data).not.toBeNull();
		expect(await AlmacenDisco.leer('00000000-0000-0000-0000-000000000000', false)).toBeNull();
	});
});
