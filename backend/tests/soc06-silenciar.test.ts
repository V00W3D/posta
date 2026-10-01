// TYPE: Functional
// ROLE: Aceptación SOC-06 (silenciar: oculta postas+avisos propios, nadie se entera).
// RESPONSIBILITY: Verificar rutas canónicas y filtrado de feed sin aviso.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB con clientes reales.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

db('SOC-06 silenciar', () => {
	test('CA-SOC-06-01 el silenciado no aparece en mi feed pero sí en el de otros', async () => {
		const s = sufijo();
		const a = await registrar(`s6a${s}`);
		const b = await registrar(`s6b${s}`);
		const c = await registrar(`s6c${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const cc = await loguear(c.username);
		const pid = await postaDe(cc, { titulo: `S6 ${s}` });
		// visible para ambos antes de silenciar
		expect(JSON.stringify((await ca.llamar('/feed?limit=50')).body)).toContain(pid);
		expect(JSON.stringify((await cb.llamar('/feed?limit=50')).body)).toContain(pid);
		// A silencia a C (canónica POST /usuarios/:username/silenciar)
		const sil = await ca.llamar(`/usuarios/${c.username}/silenciar`, { method: 'POST' });
		expect(sil.status).toBe(200);
		// A ya no lo ve, B sí
		expect(JSON.stringify((await ca.llamar('/feed?limit=50')).body)).not.toContain(pid);
		expect(JSON.stringify((await cb.llamar('/feed?limit=50')).body)).toContain(pid);
		// nadie se entera: C sin aviso de silencio
		const nt = await cc.llamar('/notificaciones?limit=50');
		expect(JSON.stringify(nt.body)).not.toContain('silencio');
		expect(JSON.stringify(nt.body)).not.toContain(a.username);
		// vínculo intacto: nadie borra sigue (silenciar no rompe vínculo)
		// desilenciar restaura (DELETE canónico → 204)
		const des = await ca.llamar(`/usuarios/${c.username}/silenciar`, { method: 'DELETE' });
		expect(des.status).toBe(204);
		expect(JSON.stringify((await ca.llamar('/feed?limit=50')).body)).toContain(pid);
	});
});
