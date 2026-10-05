// TYPE: Functional
// ROLE: Spec e2e UI-49 — menú de filtros del feed sin recorte.
// RESPONSIBILITY: Abre el menú a 1366 y 390 y afirma 0 recorte horizontal.
// MAIN OPERATION: Ninguna (spec; abre el menú y compara rects con el viewport).
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

for (const v of [
	{ name: 'desk', width: 1366, height: 768 },
	{ name: 'movil', width: 390, height: 844 }
] as const) {
	test(`UI-49 menú feed sin recorte a ${v.width}`, async ({ page }) => {
		await openAt(page, v, '/feed');
		await expect(page.locator("main").first()).toBeVisible({ timeout: 7_000 });
		await page.getByRole('button', { name: 'Filtros del feed' }).click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		const recorte = await menu.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return { left: r.left, right: r.right, w: window.innerWidth };
		});
		expect(recorte.left, 'borde izquierdo dentro').toBeGreaterThanOrEqual(-1);
		expect(recorte.right, 'borde derecho dentro').toBeLessThanOrEqual(recorte.w + 1);
		// Todos los ítems visibles sin recorte.
		for (const item of await page.getByRole('menuitem').all()) {
			await expect(item).toBeVisible();
			const r = await item.evaluate((el) => {
				const b = el.getBoundingClientRect();
				return { left: b.left, right: b.right, w: window.innerWidth };
			});
			expect(r.left, 'ítem dentro izq').toBeGreaterThanOrEqual(-1);
			expect(r.right, 'ítem dentro der').toBeLessThanOrEqual(r.w + 1);
		}
	});
}
