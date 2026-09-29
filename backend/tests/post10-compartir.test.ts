// TYPE: Functional
// ROLE: Suite de aceptación POST-10 (tarjeta Open Graph para compartir).
// RESPONSIBILITY: Verificar og:title/og:image/og:url, genérica sin filtrar y sin contar vista.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { HAS_DB, req, registrar, loguear, postaDe, sufijo, _resetRateLimits, ORIGEN } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

// El helper req() parsea JSON; el HTML de la tarjeta se lee crudo.
async function htmlDe(path: string, headers: Record<string, string> = {}): Promise<{ status: number; html: string }> {
	const res = await createApp().request(path, { headers: { origin: ORIGEN, ...headers } });
	return { status: res.status, html: await res.text() };
}

describe('POST-10 compartir con Open Graph', () => {
	gate('posta pública trae og:title, og:image y og:url', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`post10_${s}`);
		const cu = await loguear(u.username);
		const id = await postaDe(cu, {
			categoria: 'propuesta',
			titulo: `Título compartible ${s}`,
			extra: { foto: 'https://example.com/foto.jpg' }
		});
		const r = await htmlDe(`/compartir/postas/${id}`, { 'user-agent': 'Twitterbot/1.0' });
		expect(r.status).toBe(200);
		const html = r.html;
		expect(html).toContain('og:title');
		expect(html).toContain(`Título compartible ${s}`);
		expect(html).toContain('og:image');
		expect(html).toContain('https://example.com/foto.jpg');
		expect(html).toContain('og:url');
		expect(html).toContain(`/compartir/postas/${id}`);
		expect(html).toContain(`/postas/${id}`);
	});

	gate('posta borrada no filtra su título (genérica con 404)', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`post10b_${s}`);
		const cu = await loguear(u.username);
		const id = await postaDe(cu, { categoria: 'propuesta', titulo: `Secreta ${s}` });
		const borrado = await cu.llamar(`/postas/${id}`, { method: 'DELETE' });
		expect(borrado.status).toBe(200);
		const r = await htmlDe(`/compartir/postas/${id}?vista=previa`);
		expect(r.status).toBe(404);
		const html = r.html;
		expect(html).not.toContain(`Secreta ${s}`);
		expect(html).toContain('og:title');
	});

	gate('compartir no cuenta vista', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`post10v_${s}`);
		const cu = await loguear(u.username);
		const id = await postaDe(cu, { categoria: 'propuesta', titulo: `Vistas ${s}` });
		const antes = (await req(`/postas/${id}`)).body as { vistas: number };
		await htmlDe(`/compartir/postas/${id}`);
		await htmlDe(`/compartir/postas/${id}`);
		const despues = (await req(`/postas/${id}`)).body as { vistas: number };
		expect(despues.vistas - antes.vistas).toBeLessThanOrEqual(1);
	});

	gate(':id malformado da 404', async () => {
		_resetRateLimits();
		const r = await req('/compartir/postas/no-es-uuid');
		expect(r.status).toBe(404);
	});
});
