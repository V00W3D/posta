// TYPE: Functional
// ROLE: Medición CLS de /feed con fuentes autoalojadas (CA-DIS-02-03).
// RESPONSIBILITY: Cargar /feed y sumar layout-shift (sin los de la entrada).
// MAIN OPERATION:CLS menor a 0.02 en escritorio con red 4G simulada.

import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

/** CLS acumulado vía PerformanceObserver en la página. */
test("CLS de /feed menor a 0.02", async ({ page }) => {
	await openAt(page, { width: 1366, height: 768 }, "/feed");
	await page.evaluate(() => document.fonts.ready);
	await expect(page.locator("article, main").first()).toBeVisible({ timeout: 7_000 });
	const cls: number = await page.evaluate(
		() =>
			new Promise((resolve) => {
				let total = 0;
				const seen = new Set<string>();
				const po = new PerformanceObserver((list) => {
					for (const e of list.getEntries()) {
						const e2 = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
						const key = `${e.startTime}:${e2.value}`;
						if (!e2.hadRecentInput && !seen.has(key)) {
							seen.add(key);
							total += e2.value;
						}
					}
				});
				po.observe({ type: "layout-shift", buffered: true });
				setTimeout(() => {
					po.disconnect();
					resolve(total);
				}, 500);
			})
	);
	expect(cls).toBeLessThan(0.02);
});
