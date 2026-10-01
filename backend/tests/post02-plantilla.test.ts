// TYPE: Functional
// ROLE: Suite de aceptación POST-02 (plantilla por categoría).
// RESPONSIBILITY: Verificar que toda categoría tiene plantilla y la inexistente da 404.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con req público.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-02 plantilla por categoría', () => {
	gate('CA-POST-02-01 toda categoría tiene plantilla; inexistente 404', async () => {
		_resetRateLimits();
		const cat = await req('/categorias');
		expect(cat.status).toBe(200);
		const slugs = (cat.body as Array<{ slug: string }>).map((c) => c.slug);
		expect(slugs.length).toBeGreaterThan(0);
		for (const slug of slugs) {
			const r = await req(`/plantillas/${slug}`);
			expect(r.status).toBe(200);
			expect(r.body).toMatchObject({ categoria: slug });
			expect((r.body as { esquema: unknown }).esquema).toBeDefined();
		}
		const mala = await req('/plantillas/no_existe_zzz');
		expect(mala.status).toBe(404);
	});
});
