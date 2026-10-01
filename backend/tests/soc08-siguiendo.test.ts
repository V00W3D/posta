// TYPE: Functional
// ROLE: Tests del filtro Siguiendo del feed (SOC-08: origen=siguiendo en buscarPostas).
// RESPONSIBILITY: Solo seguidos y grupos miembro, sin silenciados ni bloqueados, con cercanos.
// MAIN OPERATION: suite bun test contra TEST_PG_DB=posta_test.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

const tag = () => sufijo();

describe('SOC-08 filtro Siguiendo del feed', () => {
	test('CA-SOC-08-01: solo seguidos, sin silenciados ni bloqueados', async () => {
		if (!HAS_DB) return;
		const s = tag();
		const yo = await registrar(`soc8yo${s}`);
		const seguido = await registrar(`soc8sg${s}`);
		const ajeno = await registrar(`soc8aj${s}`);
		const otro = await registrar(`soc8ot${s}`);
		const cliYo = await loguear(yo.username);
		const cliSg = await loguear(seguido.username);
		const cliAj = await loguear(ajeno.username);
		const cliOt = await loguear(otro.username);
		await cliYo.llamar(`/usuarios/${seguido.username}/seguir`, { method: 'POST' });
		await cliYo.llamar(`/usuarios/${otro.username}/seguir`, { method: 'POST' });
		const tSg = `Sg8 ${s}`;
		const tAj = `Aj8 ${s}`;
		const tOt = `Ot8 ${s}`;
		await postaDe(cliSg, { titulo: tSg });
		await postaDe(cliAj, { titulo: tAj });
		await postaDe(cliOt, { titulo: tOt });
		const feed = await cliYo.llamar('/feed?origen=siguiendo&limit=50');
		expect(feed.status).toBe(200);
		const titulos = ((feed.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(titulos).toContain(tSg);
		expect(titulos).toContain(tOt);
		expect(titulos).not.toContain(tAj);
		// silenciar al seguido → desaparece
		await cliYo.llamar(`/usuarios/${seguido.username}/silenciar`, { method: 'POST' });
		const feed2 = await cliYo.llamar('/feed?origen=siguiendo&limit=50');
		const tit2 = ((feed2.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(tit2).not.toContain(tSg);
		expect(tit2).toContain(tOt);
		// bloquear al otro seguido → desaparece también
		await cliYo.llamar(`/usuarios/${otro.username}/bloquear`, { method: 'POST' });
		const feed3 = await cliYo.llamar('/feed?origen=siguiendo&limit=50');
		const tit3 = ((feed3.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(tit3).not.toContain(tOt);
	}, 30000);

	test('CA-SOC-08-02: posta para cercanos solo si estoy en la lista', async () => {
		if (!HAS_DB) return;
		const s = tag();
		const autor = await registrar(`soc8a${s}`);
		const cerca = await registrar(`soc8c${s}`);
		const fuera = await registrar(`soc8f${s}`);
		const cliA = await loguear(autor.username);
		const cliC = await loguear(cerca.username);
		const cliF = await loguear(fuera.username);
		// ambos siguen al autor (filtro Siguiendo los incluye), solo uno es cercano
		await cliC.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cliF.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cliC.llamar(`/usuarios/${autor.username}/cercano`, { method: 'POST' });
		const rC = await cliA.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Cerc8 ${s}`, visibilidad: 'cercanos' })
		});
		expect(rC.status).toBe(201);
		const feedC = await cliC.llamar('/feed?origen=siguiendo&limit=50');
		expect(feedC.status).toBe(200);
		const titC = ((feedC.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(titC).toContain(`Cerc8 ${s}`);
		const feedF = await cliF.llamar('/feed?origen=siguiendo&limit=50');
		expect(feedF.status).toBe(200);
		const titF = ((feedF.body as Array<{ titulo: string }>) ?? []).map((p) => p.titulo);
		expect(titF).not.toContain(`Cerc8 ${s}`);
	}, 30000);
});
