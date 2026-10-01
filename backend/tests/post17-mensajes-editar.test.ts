// TYPE: Functional
// ROLE: Tests POST-17 (editar 15min + borrar mensaje propio).
// RESPONSIBILITY: Verificar edición en ventana/fuera de plazo, marca editado y 403 ajeno.
// MAIN OPERATION: CA-POST-17-01 sin DB real no corre.
import { describe, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

describe('POST-17 editar/borrar mensaje', () => {
	test('CA-POST-17-01: edición dentro y fuera de 15min; borrar ajeno 403', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		await registrar(`p17a${s}`);
		await registrar(`p17b${s}`);
		const a = await loguear(`p17a${s}`);
		const b = await loguear(`p17b${s}`);
		const posta = await postaDe(a);
		const c = await a.llamar(`/postas/${posta}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'mensaje original' })
		});
		expect(c.status).toBe(201);
		const mid = (c.body as { mensaje: { id: string } }).mensaje.id;
		// edición propia en ventana → 200 con marca editado
		const e1 = await a.llamar(`/postas/${posta}/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'mensaje corregido' })
		});
		expect(e1.status).toBe(200);
		expect((e1.body as { editado_at: string | null }).editado_at).toBeTruthy();
		// listado expone la marca editado
		const l = await a.llamar(`/postas/${posta}/mensajes?limit=10&offset=0`);
		expect(l.status).toBe(200);
		const fila = (l.body as { id: string; editado_at: string | null }[]).find((m) => m.id === mid);
		expect(fila?.editado_at).toBeTruthy();
		// edición ajena → 403
		const e2 = await b.llamar(`/postas/${posta}/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hack' })
		});
		expect(e2.status).toBe(403);
		// fuera de plazo → 400 (retroceder created_at 16 min)
		await orm().execute(sql`UPDATE mensajes SET created_at = now() - INTERVAL '16 minutes', editado_at = NULL WHERE id = ${mid}::uuid`);
		const e3 = await a.llamar(`/postas/${posta}/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'tarde' })
		});
		expect(e3.status).toBe(400);
		// borrar ajeno → 403
		const d2 = await b.llamar(`/postas/${posta}/mensajes/${mid}`, { method: 'DELETE' });
		expect(d2.status).toBe(403);
		// borrar propio → 204 y ya no lista
		const d1 = await a.llamar(`/postas/${posta}/mensajes/${mid}`, { method: 'DELETE' });
		expect(d1.status).toBe(204);
		const l2 = await a.llamar(`/postas/${posta}/mensajes?limit=10&offset=0`);
		expect((l2.body as { id: string }[]).some((m) => m.id === mid)).toBe(false);
	});
});
