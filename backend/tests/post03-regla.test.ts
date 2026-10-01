// TYPE: Functional
// ROLE: Test CA-POST-03-01 de la regla de resolución.
// RESPONSIBILITY: Verificar que las cuatro reglas se aceptan y el resto da 400.
// MAIN OPERATION: suite CA-POST-03-01 crea postas con cada regla e inválida.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, registrar, loguear, sufijo } from './helpers.ts';

const REGLAS = ['consenso', 'claim', 'expira', 'fija'] as const;

describe('CA-POST-03-01 · regla de resolución', () => {
	test('las cuatro reglas son aceptadas y cualquier otra da 400', async () => {
		if (!HAS_DB) return;
		const u = `p03_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		for (const regla of REGLAS) {
			const r = await c.llamar('/postas', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ categoria: 'propuesta', titulo: `P03 ${regla} ${sufijo()}`, regla_resolucion: regla })
			});
			expect(r.status).toBe(201);
			const id = (r.body as { id: string }).id;
			const d = await c.llamar(`/postas/${id}`);
			expect(d.status).toBe(200);
			expect((d.body as { regla_resolucion: string }).regla_resolucion).toBe(regla);
		}
		const mala = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `P03 mala ${sufijo()}`, regla_resolucion: 'sorteo' })
		});
		expect(mala.status).toBe(400);
		expect((mala.body as { error: { field?: string } }).error.field).toBe('regla_resolucion');
	});
});
