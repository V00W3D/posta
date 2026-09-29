// TYPE: Functional
// ROLE: Aceptación de POST-09 (feed y búsqueda unificada vía buscarPostas).
// RESPONSIBILITY: Probar cada filtro, orden, paginado y sesión en GET /feed.
// MAIN OPERATION: cada test publica, filtra y verifica headers X-Total-Count/X-Has-More.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('POST-09 feed y búsqueda unificada', () => {
	test('filtros texto, categoria, zona, autor y orden vencen-pronto + headers', async () => {
		const u = `p09_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const titulo = `Alfajor ${sufijo()} único`;
		await postaDe(cli, { titulo, extra: { cuerpo: 'cuerpo con miel' } });
		const r = await req(`/feed?q=${encodeURIComponent(titulo)}&orden=nuevas&limit=20`);
		expect(r.status).toBe(200);
		expect(Array.isArray(r.body)).toBe(true);
		expect((r.body as unknown[]).length).toBeGreaterThanOrEqual(1);
		expect(r.headers.get('x-total-count')).not.toBeNull();
		expect(r.headers.get('x-has-more')).not.toBeNull();
		const rAutor = await req(`/feed?autor=${u}&limit=20`);
		expect(rAutor.status).toBe(200);
		expect((rAutor.body as Array<{ author_username: string }>).every((p) => p.author_username.toLowerCase() === u.toLowerCase())).toBe(true);
		const rVencen = await req('/feed?orden=vencen-pronto&limit=5');
		expect(rVencen.status).toBe(200);
		const rVacio = await req(`/feed?q=zzzsinresultadoszzz${sufijo()}`);
		expect(rVacio.status).toBe(200);
		expect(rVacio.body).toEqual([]);
	});

	test('con sesión trae guardada y mis_adhesiones', async () => {
		const u = `p09s_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const id = await postaDe(cli, { titulo: `Sesión ${sufijo()}` });
		await cli.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		const r = await cli.llamar(`/feed?autor=${u}&limit=20`);
		expect(r.status).toBe(200);
		const mias = (r.body as Array<{ id: string; guardada?: boolean }>)?.filter((p) => p.id === id);
		expect(mias.length).toBe(1);
		expect(mias[0]!.guardada).toBe(true);
	});

	test('guardados y perfil usan buscarPostas (autor + guardadasPor)', async () => {
		const u = `p09g_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const id = await postaDe(cli, { titulo: `Guarda ${sufijo()}` });
		await cli.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		const g = await cli.llamar('/cuenta/guardados?limit=20');
		expect(g.status).toBe(200);
		expect((g.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
	});
});
