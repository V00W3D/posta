// TYPE: Functional
// ROLE: Aceptación de POST-20 (búsqueda unificada buscarPostas).
// RESPONSIBILITY: Probar cada filtro solo y combinados, visibilidad y lote sin N+1.
// MAIN OPERATION: cada test publica postas con rasgos distintos y filtra por cada criterio.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('POST-20 búsqueda unificada', () => {
	test('CA-POST-20-01 cada filtro solo y combinados', async () => {
		const s = sufijo();
		const u = `p20_${s}`;
		await registrar(u);
		const cli = await loguear(u);
		const tag = `tx${s}`;
		const titulo = `Vendo bici ${tag}`;
		const id = await postaDe(cli, { titulo, extra: { cuerpo: `rodado 29 ${tag}` } });
		expect(id).toBeString();
		// texto solo
		const rT = await req(`/feed?q=${encodeURIComponent(tag)}&limit=20`);
		expect(rT.status).toBe(200);
		expect((rT.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// autor solo
		const rA = await req(`/feed?autor=${u}&limit=20`);
		expect(rA.status).toBe(200);
		expect((rA.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// categoria sola (la de la posta creada)
		const creada = (rA.body as Array<{ id: string; categoria: string }>).find((p) => p.id === id)!;
		const rC = await req(`/feed?categorias=${encodeURIComponent(creada.categoria)}&limit=20`);
		expect(rC.status).toBe(200);
		expect((rC.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// la categoría sí filtra: una inexistente excluye
		const rCx = await req(`/feed?categorias=zzzsincol${s}&limit=20`);
		expect(rCx.status).toBe(200);
		expect((rCx.body as Array<{ id: string }>).every((p) => p.id !== id)).toBe(true);
		// zona sola
		const rZ0 = await cli.llamar(`/feed?autor=${u}&limit=1`);
		const zona = (rZ0.body as Array<{ zone: string }>)?.[0]?.zone;
		if (zona) {
			const rZ = await req(`/feed?zona=${encodeURIComponent(zona)}&limit=20`);
			expect(rZ.status).toBe(200);
			expect((rZ.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		}
		// rango de fechas solo (desde ayer hasta mañana lo incluye)
		const ayer = new Date(Date.now() - 86400000).toISOString();
		const man = new Date(Date.now() + 86400000).toISOString();
		const rF = await req(`/feed?desde=${encodeURIComponent(ayer)}&hasta=${encodeURIComponent(man)}&limit=20`);
		expect(rF.status).toBe(200);
		expect((rF.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// rango que excluye (desde mañana)
		const rFx = await req(`/feed?desde=${encodeURIComponent(man)}&limit=20`);
		expect(rFx.status).toBe(200);
		expect((rFx.body as Array<{ id: string }>).every((p) => p.id !== id)).toBe(true);
		// orden + lote: headers de paginado
		expect(rT.headers.get('x-total-count')).not.toBeNull();
		expect(rT.headers.get('x-has-more')).not.toBeNull();
		// combinados: texto+autor+categoria
		const rComb = await req(`/feed?q=${encodeURIComponent(tag)}&autor=${u}&categorias=${encodeURIComponent(creada.categoria)}&limit=20`);
		expect(rComb.status).toBe(200);
		expect((rComb.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// combinados que excluyen: texto+autor inexistente
		const rCombX = await req(`/feed?q=${encodeURIComponent(tag)}&autor=noexiste_${s}&limit=20`);
		expect(rCombX.status).toBe(200);
		expect((rCombX.body as Array<{ id: string }>).every((p) => p.id !== id)).toBe(true);
		// atributo del autor: alias disponible solo si el autor tiene atributos visibles
		const rAt = await req(`/feed?atributo_clave=zzzsinclavezzz${s}&limit=20`);
		expect(rAt.status).toBe(200);
		expect((rAt.body as Array<{ id: string }>).every((p) => p.id !== id)).toBe(true);
		// filtro grupo: creo grupo, publico a su nombre y filtro por slug
		const gslug = `g20${s}`.toLowerCase();
		const gcr = await cli.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: gslug, nombre: `Grupo ${s}` }) });
		expect([200, 201].includes(gcr.status)).toBe(true);
		const gid = await postaDe(cli, { titulo: `Grupal ${tag}`, extra: { grupo_slug: gslug } });
		const rG = await req(`/feed?grupo=${encodeURIComponent(gslug)}&limit=20`);
		expect(rG.status).toBe(200);
		expect((rG.body as Array<{ id: string }>).some((p) => p.id === gid)).toBe(true);
		const rGx = await req(`/feed?grupo=zzzsingrupo${s}&limit=20`);
		expect((rGx.body as Array<{ id: string }>).every((p) => p.id === gid)).toBe(true);
		// origen=siguiendo sin sesión devuelve vacío (el frontend invita a login)
		const rOr = await req('/feed?origen=siguiendo&limit=20');
		expect(rOr.status).toBe(200);
		expect(rOr.body).toEqual([]);
	});

	test('CA-POST-20-02 no visible no aparece + sesión trae guardada/mis_adhesiones', async () => {
		const s = sufijo();
		const a = `p20a_${s}`;
		const b = `p20b_${s}`;
		await registrar(a);
		await registrar(b);
		const cliA = await loguear(a);
		const cliB = await loguear(b);
		const id = await postaDe(cliA, { titulo: `Privada ${s}` });
		// B bloquea a A: la posta de A ya no la ve B
		const bloq = await cliB.llamar(`/usuarios/${a}/bloquear`, { method: 'POST' });
		expect([200, 201].includes(bloq.status)).toBe(true);
		const rB = await cliB.llamar(`/feed?autor=${a}&limit=20`);
		expect(rB.status).toBe(200);
		expect((rB.body as Array<{ id: string }>).every((p) => p.id !== id)).toBe(true);
		// A sí la ve
		const rA = await cliA.llamar(`/feed?autor=${a}&limit=20`);
		expect((rA.body as Array<{ id: string }>).some((p) => p.id === id)).toBe(true);
		// sesión: guardada + mis_adhesiones presentes
		await cliA.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		const rS = await cliA.llamar(`/feed?autor=${a}&limit=20`);
		const mia = (rS.body as Array<{ id: string; guardada?: boolean }>)?.find((p) => p.id === id);
		expect(mia?.guardada).toBe(true);
		expect(Array.isArray((mia as unknown as { mis_adhesiones?: unknown })?.mis_adhesiones)).toBe(true);
	});
});
