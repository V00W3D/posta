// TYPE: Functional
// ROLE: Tests POST-19 (fijar encuentro válido/inválido y visible en posta).
// RESPONSIBILITY: Verificar CA-POST-19-01 con lugar+hora válidos, 400 inválido y encuentro visible.
// MAIN OPERATION: POST /postas/:id/encuentro 201 + GET /postas/:id con items; inválidos 400 con field.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

describe('POST-19 encuentro', () => {
	test('CA-POST-19-01 fijar válido y rechazar inválido, visible en posta', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		await registrar(`po19a${s}`);
		const a = await loguear(`po19a${s}`);
		const posta = await postaDe(a);
		const enc = await a.llamar(`/postas/${posta}/encuentro`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ lugar: 'Plaza central', cuando: 'Mañana 18 h' })
		});
		expect(enc.status).toBe(201);
		const det = await a.llamar(`/postas/${posta}`);
		expect(det.status).toBe(200);
		const items = (det.body as { items: { kind: string; label: string }[] }).items;
		expect(items.some((i) => i.kind === 'date' && i.label === 'encuentro')).toBe(true);
		expect(items.some((i) => i.kind === 'attribute' && i.label === 'lugar')).toBe(true);
		// inválido: lugar vacío (solo espacios) → 400 con field
		const malo = await a.llamar(`/postas/${posta}/encuentro`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ lugar: '   ', cuando: 'Mañana 18 h' })
		});
		expect(malo.status).toBe(400);
		expect((malo.body as { error: { code: string; field: string } }).error.code).toBe('VALIDATION');
		expect((malo.body as { error: { code: string; field: string } }).error.field).toBe('lugar');
	});
});
