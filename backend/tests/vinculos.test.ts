// TYPE: Functional
// ROLE: Tests de vínculos seguir/cercano (SOC-01).
// RESPONSIBILITY: Verificar seguir público, autoseguimiento, idempotencia y cercano.
// MAIN OPERATION: vinculos.test.ts corre seguir→estado→desvincular dos veces contra TEST_PG_DB.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('vinculos SOC-01', () => {
	test('seguir público inmediato, idempotente y desvincular dos veces', async () => {
		const a = `sga${sufijo()}`;
		const b = `sgb${sufijo()}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const r1 = await ca.llamar(`/usuarios/${b}/seguir`, { method: 'POST' });
		expect(r1.status).toBe(201);
		const r2 = await ca.llamar(`/usuarios/${b}/seguir`, { method: 'POST' });
		expect(r2.status).toBe(200);
		const est = await ca.llamar(`/usuarios/${b}/vinculo`);
		expect(est.status).toBe(200);
		expect((est.body as { estado: string }).estado).toBe('sigue');
		const d1 = await ca.llamar(`/usuarios/${b}/seguir`, { method: 'DELETE' });
		expect(d1.status).toBe(204);
		const d2 = await ca.llamar(`/usuarios/${b}/seguir`, { method: 'DELETE' });
		expect(d2.status).toBe(204);
		const est2 = await ca.llamar(`/usuarios/${b}/vinculo`);
		expect((est2.body as { estado: string }).estado).toBe('ninguno');
	});

	test('autoseguimiento da 400 y destino inexistente da 404', async () => {
		const a = `sgc${sufijo()}`;
		await registrar(a);
		const ca = await loguear(a);
		const auto = await ca.llamar(`/usuarios/${a}/seguir`, { method: 'POST' });
		expect(auto.status).toBe(400);
		const no = await ca.llamar('/usuarios/nadieexiste12345/seguir', { method: 'POST' });
		expect(no.status).toBe(404);
	});

	test('cercano sin seguir da 400; con seguir marca sin notificar', async () => {
		const a = `sgd${sufijo()}`;
		const b = `sge${sufijo()}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const sin = await ca.llamar(`/usuarios/${b}/cercano`, { method: 'POST' });
		expect(sin.status).toBe(400);
		await ca.llamar(`/usuarios/${b}/seguir`, { method: 'POST' });
		const cer = await ca.llamar(`/usuarios/${b}/cercano`, { method: 'POST' });
		expect(cer.status).toBe(200);
		expect((cer.body as { cercano: boolean }).cercano).toBe(true);
		const est = await ca.llamar(`/usuarios/${b}/vinculo`);
		expect((est.body as { cercano: boolean }).cercano).toBe(true);
	});

	test('seguir exige sesión', async () => {
		const r = await req('/usuarios/alguien/seguir', { method: 'POST' });
		expect(r.status).toBe(401);
	});
});
