// TYPE: Functional
// ROLE: Spec e2e de cámara del mapa (CA-MAPA-06-01).
// RESPONSIBILITY: Verificar el acotado de zoom 0.3–4 por URL.
// MAIN OPERATION: Ninguna (spec).
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

test('zoom acotado 0.3-4', async ({ page }) => {
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/mapa?z=9');
	await expect(page.locator("main").first()).toBeVisible({ timeout: 7_000 });
	let z = await page.evaluate(() => new URL(window.location.href).searchParams.get('z'));
	console.log('Z-ALTO=' + z);
	expect(Number(z) <= 4, 'z=9 acotado a 4').toBe(true);
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/mapa?z=0.01');
	await expect(page.locator("main").first()).toBeVisible({ timeout: 7_000 });
	z = await page.evaluate(() => new URL(window.location.href).searchParams.get('z'));
	console.log('Z-BAJO=' + z);
	expect(Number(z) >= 0.3, 'z=0.01 acotado a 0.3').toBe(true);
});
