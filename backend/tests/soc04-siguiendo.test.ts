// TYPE: Functional
// ROLE: Tests del feed Siguiendo (SOC-04: origen=siguiendo en buscarPostas).
// RESPONSIBILITY: Solo seguidos y grupos miembro, sin silenciados, con cercanos.
// MAIN OPERATION: suite bun test contra TEST_PG_DB=posta_test.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

const tag = () => sufijo();

describe('SOC-04 feed Siguiendo', () => {
	test('solo seguidos, sin silenciados; cercano visible con acceso', async () => {
		if (!HAS_DB) return;
		const s = tag();
		const yo = await registrar(`soc4yo${s}`);
		const seguido = await registrar(`soc4sg${s}`);
		const ajeno = await registrar(`soc4aj${s}`);
		const cliYo = await loguear(yo.username);
		const cliSg = await loguear(seguido.username);
		const cliAj = await loguear(ajeno.username);
		await cliYo.llamar(`/usuarios/${seguido.username}/seguir`, { method: 'POST' });
		// cercano: seguir + marcar cercano
		await cliYo.llamar(`/usuarios/${seguido.username}/cercano`, { method: 'POST' });
		const tSg = `Sg ${s}`;
		const tAj = `Aj ${s}`;
		await postaDe(cliSg, { titulo: tSg });
		await postaDe(cliAj, { titulo: tAj });
		// posta de cercanos del seguido (visibilidad cercanos): la ve por ser cercano
		const rC = await cliSg.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Cerc ${s}`, visibilidad: 'cercanos' })
		});
		expect(rC.status).toBe(201);
		const feed = await cliYo.llamar('/feed?origen=siguiendo&limit=50');
		expect(feed.status).toBe(200);
		const titulos = ((feed.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(titulos).toContain(tSg);
		expect(titulos).toContain(`Cerc ${s}`);
		expect(titulos).not.toContain(tAj);
		// silenciar al seguido → desaparece
		await cliYo.llamar(`/usuarios/${seguido.username}/silenciar`, { method: 'POST' });
		const feed2 = await cliYo.llamar('/feed?origen=siguiendo&limit=50');
		const tit2 = ((feed2.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(tit2).not.toContain(tSg);
	}, 30000);

	test('sin sesión devuelve vacío (el frontend invita a login)', async () => {
		if (!HAS_DB) return;
		const { req } = await import('./helpers.ts');
		const r = await req('/feed?origen=siguiendo&limit=20');
		expect(r.status).toBe(200);
		expect(r.body).toEqual([]);
	}, 30000);

	test('posta de mi grupo aparece aunque no siga al autor', async () => {
		if (!HAS_DB) return;
		const s = tag();
		const dueno = await registrar(`soc4d${s}`);
		const miembro = await registrar(`soc4m${s}`);
		const cliD = await loguear(dueno.username);
		const cliM = await loguear(miembro.username);
		const slug = `soc4g${s}`.toLowerCase();
		const g = await cliD.llamar('/grupos', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ slug, nombre: `Grupo ${slug}` })
		});
		expect(g.status).toBe(201);
		await cliM.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await cliD.llamar(`/grupos/${slug}/aceptar`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: miembro.username })
		});
		const t = `Grupo ${s}`;
		await postaDe(cliD, { titulo: t, extra: { grupo_slug: slug } });
		const feed = await cliM.llamar('/feed?origen=siguiendo&limit=50');
		const titulos = ((feed.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(titulos).toContain(t);
	}, 30000);
});
