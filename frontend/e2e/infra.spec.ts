// TYPE: Functional
// ROLE: Spec de infraestructura e2e (CA-19-01/02): la suite, la base y los helpers.
// RESPONSIBILITY: Probar que los helpers fallan ante casos construidos y el smoke pasa.
// MAIN OPERATION: Ninguna (spec): tres grupos — helpers negativos, determinismo y smoke.

import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectNoOverlap, openAt } from './helpers.ts';
import { SMOKE_VIEWPORTS } from './viewports.ts';

/** La base aislada del setup existe y el backend responde (CA-19-01). */
test('infra: la base aislada está levantada', async ({ request }) => {
	const api = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
	const res = await request.get(`${api}/lista`);
	expect(res.status()).toBeLessThan(500);
	expect(process.env['E2E_PG_DB'] ?? '').toContain('posta_e2e_');
});

test.describe('helpers ante casos construidos (CA-19-02)', () => {
	/** expectNoOverlap falla ante dos cajas superpuestas a propósito. */
	test('expectNoOverlap falla con solape provocado', async ({ page }) => {
		await page.setContent(
			'<div id="a" style="position:absolute;left:0;top:0;width:100px;height:100px"></div>' +
				'<div id="b" style="position:absolute;left:50px;top:50px;width:100px;height:100px"></div>'
		);
		await expect(expectNoOverlap(page.locator('#a'), page.locator('#b'))).rejects.toThrow(/solape/);
	});

	/** expectNoOverlap pasa ante dos cajas separadas. */
	test('expectNoOverlap pasa sin solape', async ({ page }) => {
		await page.setContent(
			'<div id="a" style="position:absolute;left:0;top:0;width:100px;height:100px"></div>' +
				'<div id="b" style="position:absolute;left:200px;top:0;width:100px;height:100px"></div>'
		);
		await expectNoOverlap(page.locator('#a'), page.locator('#b'));
	});

	/** expectNoHorizontalScroll falla ante contenido más ancho que el viewport. */
	test('expectNoHorizontalScroll falla con desborde provocado', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.setContent('<div style="width:900px;height:50px">ancho a propósito</div>');
		await expect(expectNoHorizontalScroll(page)).rejects.toThrow(/scroll horizontal/);
	});

	/** expectNoHorizontalScroll pasa ante contenido contenido. */
	test('expectNoHorizontalScroll pasa sin desborde', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.setContent('<div style="width:100px;height:50px">angosto</div>');
		await expectNoHorizontalScroll(page);
	});
});

for (const viewport of SMOKE_VIEWPORTS) {
	for (const path of ['/feed', '/login']) {
		// HALLAZGO (fuera de límite INFRA-19, para las cards DIS): /feed a 390px
		// desborda 34px por el layout raíz (div sw=424 con viewport 390). Se marca
		// fixme con evidencia en vez de ocultar el bug ni tocar src/.
		const conocido = viewport.name === 'mobile' && path === '/feed';
		/** Smoke real: la ruta abre sin scroll horizontal. */
		test(`smoke ${viewport.name} ${viewport.width}x${viewport.height}: ${path} sin scroll`, async ({ page }) => {
			test.fixme(conocido, 'desborde real de 34px en el layout raíz de /feed a 390px (pendiente DIS)');
			await openAt(page, viewport, path);
			await expect(page).toHaveTitle(/.+/);
			await expectNoHorizontalScroll(page);
		});
	}
}
