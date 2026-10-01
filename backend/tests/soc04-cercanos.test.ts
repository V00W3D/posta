// TYPE: Functional
// ROLE: Tests SOC-04 lista de cercanos (canónica /me/cercanos/:username).
// RESPONSIBILITY: Verificar 400 sin seguir previo, marca sin aviso y alias.
// MAIN OPERATION: soc04-cercanos.test.ts corre PUT canónico+alias y DELETE contra TEST_PG_DB.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('cercanos SOC-04', () => {
	test('CA-SOC-04-01 marcar sin seguir da 400 y no notifica', async () => {
		const s = sufijo();
		const a = await registrar(`c4a${s}`);
		const b = await registrar(`c4b${s}`);
		const ca = await loguear(a.username);
		const sin = await ca.llamar(`/me/cercanos/${b.username}`, { method: 'PUT' });
		expect(sin.status).toBe(400);
		// Sin aviso: el destino no tiene notificaciones.
		const cb = await loguear(b.username);
		const notifs = await cb.llamar('/notificaciones');
		expect(notifs.status).toBe(200);
		expect((notifs.body as unknown[]).length).toBe(0);
		// Con seguir previo marca 200 sin notificar.
		await ca.llamar(`/usuarios/${b.username}/seguir`, { method: 'POST' });
		const marca = await ca.llamar(`/me/cercanos/${b.username}`, { method: 'PUT' });
		expect(marca.status).toBe(200);
		expect((marca.body as { cercano: boolean }).cercano).toBe(true);
		const notifs2 = await cb.llamar('/notificaciones');
		const tipos = (notifs2.body as Array<{ tipo: string }>).map((n) => n.tipo);
		expect(tipos.filter((t) => t.includes('cercan'))).toEqual([]);
		// DELETE canónico quita la marca.
		const q = await ca.llamar(`/me/cercanos/${b.username}`, { method: 'DELETE' });
		expect(q.status).toBe(204);
		const est = await ca.llamar(`/usuarios/${b.username}/vinculo`);
		expect((est.body as { cercano: boolean }).cercano).toBe(false);
	});

	test('alias POST /usuarios/:username/cercano sigue funcionando', async () => {
		const s = sufijo();
		const a = await registrar(`c4c${s}`);
		const b = await registrar(`c4d${s}`);
		const ca = await loguear(a.username);
		await ca.llamar(`/usuarios/${b.username}/seguir`, { method: 'POST' });
		const r = await ca.llamar(`/usuarios/${b.username}/cercano`, { method: 'POST' });
		expect(r.status).toBe(200);
	});
});
