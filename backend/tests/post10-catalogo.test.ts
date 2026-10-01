// TYPE: Functional
// ROLE: Suite de aceptación POST-10 (catálogo de siete categorías).
// RESPONSIBILITY: Verificar slug/nombre/color/icono/estado y exclusión de desactivadas.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req.

import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { categorias } from '../src/schema.ts';
import { HAS_DB, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-10 catálogo de categorías', () => {
	gate('CA-POST-10-01 el catálogo trae color e icono de las siete categorías', async () => {
		_resetRateLimits();
		const r = await req('/categorias');
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ slug: string; label_es: string; accent_hex: string; icon: string; active: boolean }>;
		expect(lista.length).toBe(7);
		for (const c of lista) {
			expect(typeof c.slug).toBe('string');
			expect(typeof c.label_es).toBe('string');
			expect(/^#[0-9A-Fa-f]{6}$/.test(c.accent_hex)).toBe(true);
			expect(typeof c.icon).toBe('string');
			expect(c.icon.length).toBeGreaterThan(0);
			expect(c.active).toBe(true);
		}
		// Desactivada no se ofrece pero sus postas siguen visibles (sistema POST-10.1).
		await orm().update(categorias).set({ active: false }).where(eq(categorias.slug, 'lugares'));
		try {
			const r2 = await req('/categorias');
			expect((r2.body as Array<{ slug: string }>).some((c) => c.slug === 'lugares')).toBe(false);
			expect((r2.body as Array<unknown>).length).toBe(6);
		} finally {
			await orm().update(categorias).set({ active: true }).where(eq(categorias.slug, 'lugares'));
		}
	});
});
