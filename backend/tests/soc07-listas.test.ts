// TYPE: Functional
// ROLE: Tests SOC-07: listas seguidores/seguidos y contadores con gaps de auditoría.
// RESPONSIBILITY: Verificar paginación, privada 404, bajas y bloqueados excluidos.
// MAIN OPERATION: sigue/bloquea/baja entre usuarios de prueba y lee listas+contadores.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req } from './helpers.ts';
import { sufijo } from './helpers.ts';

describe('SOC-07 listas y contadores', () => {
	test('CA-SOC-07-01: paginación, contador correcto y bloqueados excluidos', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		const a = await registrar(`s07a${s}`);
		const b = await registrar(`s07b${s}`);
		const c = await registrar(`s07c${s}`);
		const v = await registrar(`s07v${s}`);
		const ca = await loguear(a.username);
		const cv = await loguear(v.username);
		await ca.llamar(`/usuarios/${b.username}/seguir`, { method: 'POST' });
		await ca.llamar(`/usuarios/${c.username}/seguir`, { method: 'POST' });
		await ca.llamar(`/usuarios/${v.username}/seguir`, { method: 'POST' });
		// El visor bloquea a b: b desaparece de listas y contadores del visor.
		await cv.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' });
		const cont = await cv.llamar(`/usuarios/${a.username}/contadores`);
		expect(cont.status).toBe(200);
		expect(cont.body).toMatchObject({ seguidores: 0, seguidos: 2 });
		// Contador propio sin filtro sigue en 3.
		const propio = await ca.llamar(`/usuarios/${a.username}/contadores`);
		expect(propio.body).toMatchObject({ seguidos: 3 });
		const pag = await ca.llamar(`/usuarios/${a.username}/seguidos?limit=2&offset=0`);
		expect(pag.status).toBe(200);
		expect((pag.body as unknown[]).length).toBe(2);
		expect(pag.headers.get('X-Total-Count')).toBe('3');
		expect(pag.headers.get('X-Has-More')).toBe('true');
		const pag2 = await ca.llamar(`/usuarios/${a.username}/seguidos?limit=2&offset=2`);
		expect((pag2.body as unknown[]).length).toBe(1);
		expect(pag2.headers.get('X-Has-More')).toBe('false');
		// Lista del visor que bloqueó: b excluido.
		const segV = await cv.llamar(`/usuarios/${a.username}/seguidos`);
		const nombres = (segV.body as Array<{ username: string }>).map((f) => f.username);
		expect(nombres).not.toContain(b.username);
	});

	test('CA-SOC-07-01b: privada 404 y bajas excluidas', async () => {
		if (!HAS_DB) return;
		const s = sufijo();
		const p = await registrar(`s07p${s}`);
		const x = await registrar(`s07x${s}`);
		const f = await registrar(`s07f${s}`);
		const cx = await loguear(x.username);
		const cf = await loguear(f.username);
		await cf.llamar(`/usuarios/${p.username}/seguir`, { method: 'POST' });
		const { orm } = await import('../src/config/pgsql.ts');
		const { users } = await import('../src/schema.ts');
		const { eq } = await import('drizzle-orm');
		await orm().update(users).set({ visibilidad: 'privado' }).where(eq(users.id, p.user_id));
		expect((await cx.llamar(`/usuarios/${p.username}/seguidores`)).status).toBe(404);
		expect((await cx.llamar(`/usuarios/${p.username}/seguidos`)).status).toBe(404);
		expect((await cx.llamar(`/usuarios/${p.username}/contadores`)).status).toBe(404);
		// Baja: f se da de baja y desaparece del conteo.
		await orm().update(users).set({ deleted: true }).where(eq(users.id, f.user_id));
		const cp = await loguear(p.username);
		// Dueño sí ve (privada no lo bloquea) pero el contador excluye la baja.
		const cont = await cp.llamar(`/usuarios/${p.username}/contadores`);
		expect(cont.status).toBe(200);
		expect(cont.body).toMatchObject({ seguidores: 0 });
		const _r = await req(`/usuarios/${f.username}/seguidores`);
		expect(_r.status).toBe(404);
	});
});
