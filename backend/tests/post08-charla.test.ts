// TYPE: Functional
// ROLE: Tests POST-08 (conversación: editar/borrar/paginación/lector/bloqueo).
// RESPONSIBILITY: Verificar el chat propio con ventana de 15 min, 403 ajeno y lector que propone.
// MAIN OPERATION: publicar/listar paginado/editar/borrar/encuentro sin DB real no corre.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

describe('POST-08 conversación', () => {
	test('publicar, paginar, editar en ventana, borrar propio y 403 ajeno', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		await registrar(`po8a${s}`);
		await registrar(`po8b${s}`);
		const a = await loguear(`po8a${s}`);
		const b = await loguear(`po8b${s}`);
		const posta = await postaDe(a);
		// publicar
		const c1 = await a.llamar(`/postas/${posta}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'nos vemos mañana a las 18' })
		});
		expect(c1.status).toBe(201);
		const mid = (c1.body as { mensaje: { id: string } }).mensaje.id;
		expect((c1.body as { detecciones: unknown[] }).detecciones.length).toBeGreaterThan(0);
		await b.llamar(`/postas/${posta}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'dale, ahí estaré' })
		});
		// paginado: 2 mensajes, limit 1
		const l1 = await a.llamar(`/postas/${posta}/mensajes?limit=1&offset=0`);
		expect(l1.status).toBe(200);
		expect((l1.body as unknown[]).length).toBe(1);
		expect(l1.headers.get('x-total-count')).toBe('2');
		expect(l1.headers.get('x-has-more')).toBe('true');
		// editar propio en ventana
		const e1 = await a.llamar(`/postas/${posta}/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'nos vemos mañana a las 19' })
		});
		expect(e1.status).toBe(200);
		// editar ajeno → 403
		const e2 = await b.llamar(`/postas/${posta}/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hack' })
		});
		expect(e2.status).toBe(403);
		// borrar ajeno → 403
		const d2 = await b.llamar(`/postas/${posta}/mensajes/${mid}`, { method: 'DELETE' });
		expect(d2.status).toBe(403);
		// borrar propio → 204
		const d1 = await a.llamar(`/postas/${posta}/mensajes/${mid}`, { method: 'DELETE' });
		expect(d1.status).toBe(204);
	});

	test('lector propone sin cambiar nada y encuentro visible en detalle', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		await registrar(`po8c${s}`);
		const a = await loguear(`po8c${s}`);
		const posta = await postaDe(a);
		const c = await a.llamar(`/postas/${posta}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hola, ¿cómo andás?' })
		});
		expect(c.status).toBe(201);
		expect((c.body as { detecciones: unknown[] }).detecciones).toEqual([]);
		const enc = await a.llamar(`/postas/${posta}/encuentro`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ lugar: 'Plaza central', cuando: 'Mañana 18 h' })
		});
		expect(enc.status).toBe(201);
		const det = await a.llamar(`/postas/${posta}`);
		expect(det.status).toBe(200);
		const items = (det.body as { items: { kind: string }[] }).items;
		expect(items.some((i) => i.kind === 'date')).toBe(true);
	});
});
