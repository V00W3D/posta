// TYPE: Functional
// ROLE: Tests de aceptación AUTH-17 (baja propia con confirmación BAJA).
// RESPONSIBILITY: Verificar CA-AUTH-17-01 (perfil+postas 404) y CA-AUTH-17-02 (sin BAJA no hay baja).
// MAIN OPERATION: suite AUTH-17 contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { req, HAS_DB, registrar, loguear, sufijo, postaDe, CLAVE } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-17 dar de baja mi cuenta (db)', () => {
	gate('CA-AUTH-17-01: dada de baja, perfil y postas devuelven 404 a terceros', async () => {
		const s = sufijo();
		const a = await registrar(`a17_${s}`);
		const ca = await loguear(a.username);
		const pid = await postaDe(ca);
		const baja = await ca.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, confirmacion: 'BAJA' })
		});
		expect(baja.status).toBe(200);
		expect(await req(`/usuarios/${a.username}/perfil`)).toMatchObject({ status: 404 });
		expect(await req(`/postas/${pid}`)).toMatchObject({ status: 404 });
		const feed = await req('/feed?limit=100');
		expect((feed.body as Array<{ id: string }>).some((f) => f.id === pid)).toBe(false);
		// sesiones revocadas: la cookie ya no vale
		expect(await ca.llamar('/auth/me')).toMatchObject({ status: 401 });
	});

	gate('CA-AUTH-17-02: sin la confirmación BAJA no se da de baja', async () => {
		const s = sufijo();
		const u = await registrar(`a17b_${s}`);
		const c = await loguear(u.username);
		for (const body of [
			JSON.stringify({ password: CLAVE }),
			JSON.stringify({ password: CLAVE, confirmacion: 'baja' }),
			JSON.stringify({ password: CLAVE, confirmacion: '' })
		]) {
			const r = await c.llamar('/me', {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body
			});
			expect(r.status).toBe(400);
		}
		// la cuenta sigue viva
		expect((await c.llamar('/auth/me')).status).toBe(200);
	});
});
