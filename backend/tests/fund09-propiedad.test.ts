// TYPE: Functional
// ROLE: Aceptación FUND-09 (guard de propiedad: 403 público ajeno, 404 privado sin oráculo).
// RESPONSIBILITY: Verificar 404 inexistente, 403 ajeno público y 404 ajeno privado idéntico.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, registrar, loguear, req, sufijo, postaDe } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const NUL = '00000000-0000-0000-0000-000000000000';
const JH = { 'content-type': 'application/json' } as Record<string, string>;

const sinRid = (b: unknown): string => {	const c = JSON.parse(JSON.stringify(b)) as { error?: Record<string, unknown> };
	if (c.error) delete c.error.request_id;
	return JSON.stringify(c);
}

describe('FUND-09 guard de propiedad', () => {
	gate('CA-FUND-09-01: ajeno público 403; ajeno privado 404 idéntico a inexistente', async () => {
		const s = sufijo();
		const a = await loguear((await registrar(`f09a_${s}`)).username);
		const b = await loguear((await registrar(`f09b_${s}`)).username);

		// Público: posta ajena → 403; inexistente → 404.
		const posta = await postaDe(a);
		const ajena = await b.llamar(`/postas/${posta}`, { method: 'PATCH', headers: JH, body: JSON.stringify({ titulo: 'hack' }) });
		expect(ajena.status).toBe(403);
		const noex = await b.llamar(`/postas/${NUL}`, { method: 'PATCH', headers: JH, body: JSON.stringify({ titulo: 'hack' }) });
		expect(noex.status).toBe(404);

		// Público: grupo ajeno → 403; inexistente → 404.
		const g = await a.llamar('/grupos', { method: 'POST', headers: JH, body: JSON.stringify({ slug: `f09g_${s}`, nombre: 'F09' }) });
		expect(g.status).toBe(201);
		const gAjena = await b.llamar(`/grupos/f09g_${s}`, { method: 'PATCH', headers: JH, body: JSON.stringify({ nombre: 'hack' }) });
		expect(gAjena.status).toBe(403);
		const gNoex = await b.llamar('/grupos/no-existe-f09', { method: 'PATCH', headers: JH, body: JSON.stringify({ nombre: 'hack' }) });
		expect(gNoex.status).toBe(404);

		// Privado: sesión ajena → 404 idéntico a inexistente (cuerpo igual).
		const sesB = await b.llamar('/me/sesiones');
		expect(sesB.status).toBe(200);
		const famB = (sesB.body as Array<{ family_id: string }>)[0]?.family_id;
		expect(famB).toBeTruthy();
		const sesAjena = await a.llamar(`/me/sesiones/${famB}`, { method: 'DELETE' });
		const sesNula = await a.llamar(`/me/sesiones/${NUL}`, { method: 'DELETE' });
		expect(sesAjena.status).toBe(404);
		expect(sesNula.status).toBe(404);
		expect(sinRid(sesAjena.body)).toBe(sinRid(sesNula.body));

		// Privado: directo ajeno → 404 idéntico a inexistente.
		const env = await a.llamar(`/mensajes/directos/${b.username}`, { method: 'POST', headers: JH, body: JSON.stringify({ cuerpo: 'hola f09, ¿cómo va?' }) });
		expect(env.status).toBe(201);
		const mid = (env.body as { id: string }).id;
		const c = await loguear((await registrar(`f09c_${s}`)).username);
		const mAjeno = await c.llamar(`/mensajes/${mid}`, { method: 'PATCH', headers: JH, body: JSON.stringify({ cuerpo: 'hackeo el mensaje ajeno' }) });
		const mNulo = await c.llamar(`/mensajes/${NUL}`, { method: 'PATCH', headers: JH, body: JSON.stringify({ cuerpo: 'hackeo el mensaje ajeno' }) });
		expect(mAjeno.status).toBe(404);
		expect(mNulo.status).toBe(404);
		expect(sinRid(mAjeno.body)).toBe(sinRid(mNulo.body));

		// Privado: notificación ajena → 404 idéntico a inexistente.
		const notifsB = await b.llamar('/notificaciones');
		expect(notifsB.status).toBe(200);
		const nid = (notifsB.body as Array<{ id: string }>)[0]?.id;
		if (nid) {
			const nAjena = await a.llamar(`/notificaciones/${nid}/leida`, { method: 'PATCH' });
			const nNula = await a.llamar(`/notificaciones/${NUL}/leida`, { method: 'PATCH' });
			expect(nAjena.status).toBe(404);
			expect(nNula.status).toBe(404);
			expect(sinRid(nAjena.body)).toBe(sinRid(nNula.body));
		} else {
			// Sin notificaciones para B: al menos inexistente es 404 sin oráculo.
			const nNula = await a.llamar(`/notificaciones/${NUL}/leida`, { method: 'PATCH' });
			expect(nNula.status).toBe(404);
		}
		expect((await req('/health')).status).toBeLessThan(500);
	});
});
