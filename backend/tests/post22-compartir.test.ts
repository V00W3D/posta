// TYPE: Functional
// ROLE: Suite de aceptación POST-22 (compartir una posta con Open Graph).
// RESPONSIBILITY: Verificar og:title/og:image/og:url en pública y genérica sin filtrar en privada.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { HAS_DB, registrar, loguear, postaDe, sufijo, _resetRateLimits, ORIGEN } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

// El helper req() parsea JSON; el HTML de la tarjeta se lee crudo.
async function htmlDe(path: string, headers: Record<string, string> = {}): Promise<{ status: number; html: string }> {
	const res = await createApp().request(path, { headers: { origin: ORIGEN, ...headers } });
	return { status: res.status, html: await res.text() };
}

describe('POST-22 compartir una posta', () => {
	gate('CA-POST-22-01 pública trae og:title, og:image y og:url', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`post22_${s}`);
		const cu = await loguear(u.username);
		const id = await postaDe(cu, {
			categoria: 'propuesta',
			titulo: `Título compartible ${s}`,
			extra: { foto: 'https://example.com/foto.jpg' }
		});
		const antes = await cu.llamar(`/postas/${id}`);
		const r = await htmlDe(`/compartir/postas/${id}`, { 'user-agent': 'Twitterbot/1.0' });
		expect(r.status).toBe(200);
		const despues = await cu.llamar(`/postas/${id}`);
		expect((despues.body as { vistas?: number }).vistas).toBe((antes.body as { vistas?: number }).vistas);		expect(r.html).toContain('og:title');
		expect(r.html).toContain(`Título compartible ${s}`);
		expect(r.html).toContain('og:image');
		expect(r.html).toContain('https://example.com/foto.jpg');
		expect(r.html).toContain('og:url');
		expect(r.html).toContain(`/compartir/postas/${id}`);
		expect(r.html).toContain(`/postas/${id}`);
	});

	gate('CA-POST-22-02 privada no filtra su título (genérica con 404)', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`post22b_${s}`);
		const cu = await loguear(u.username);
		const id = await postaDe(cu, {
			categoria: 'propuesta',
			titulo: `Secreta ${s}`,
			extra: { visibilidad: 'solo_yo' }
		});
		const r = await htmlDe(`/compartir/postas/${id}`);
		expect(r.status).toBe(404);
		expect(r.html).not.toContain(`Secreta ${s}`);
		expect(r.html).toContain('og:title');
	});
});
