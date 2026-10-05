// TYPE: Functional
// ROLE: Spec e2e del feed (CA-UI-07-01/02/03/04/06/11).
// RESPONSIBILITY: DOM limpio, URL+scroll, scroll preservado, viewport, 320px, acción única.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo, sin rate-limits).
import { execFileSync } from 'node:child_process';
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

test('feed UI-07', async ({ page }) => {
	psql(`INSERT INTO postas (author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT v.id, c.id, '{aviso}', 'UI07 ' || g, 'cuerpo', now() - ((30 - g) || ' seconds')::interval
		FROM generate_series(1, 30) g
		CROSS JOIN (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT DO NOTHING`);
	// CA-01: sin título visible, sin Publicar, sin zonas.
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/feed');
	await expect(page.locator('article').first()).toBeVisible({ timeout: 7_000 });
	expect(await page.locator('h1:not(.sr-only)').count()).toBe(0);
	expect(await page.getByRole('button', { name: 'Publicar' }).count()).toBe(0);
	expect(await page.getByText(/zona/i).count()).toBe(0);
	// CA-04: menú de filtros y primer papelito en viewport.
	await expect(page.getByRole('button', { name: 'Filtros del feed' })).toBeVisible();
	const primera = page.locator('article').first();
	await expect(primera).toBeInViewport();
	// CA-02: propiedad filtra, URL cambia y scroll vuelve arriba.
	await page.mouse.wheel(0, 1500);
	await page.waitForFunction(() => window.scrollY > 0).catch(() => undefined);
	await page.getByRole('button', { name: 'Filtros del feed' }).click();
	await page.getByRole('menuitem', { name: 'Propiedad: Aviso' }).click();
	await page.waitForURL('**prop=aviso**', { timeout: 10_000 });
	await page.waitForFunction(() => window.scrollY < 100, undefined, { timeout: 7_000 });
	const y = await page.evaluate(() => window.scrollY);
	expect(y, 'scroll al inicio').toBeLessThan(100);
	// CA-03 POST-10: expandir inline y colapsar sin navegar, scroll conservado.
	await page.mouse.wheel(0, 1200);
	await expect(page.locator('article.tablon-item').first()).toBeVisible({ timeout: 7_000 });
	const visible = page.locator('article.tablon-item');
	const n = await visible.count();
	expect(n, 'hay tarjetas').toBeGreaterThan(0);
	const objetivo = visible.nth(Math.min(2, n - 1));
	await objetivo.scrollIntoViewIfNeeded();
	const yAntes = await page.evaluate(() => window.scrollY);
	// POST-10: "Abrir el post" expande inline (vía teclado: el botón es
	// solo-lectura-en-pantalla; el clic de mouse lo intercepta la tarjeta).
	const abrir = objetivo.getByRole('button', { name: /Abrir el post/ });
	await abrir.focus();
	await page.keyboard.press('Enter');
	await page.waitForURL('**/feed*post=*', { timeout: 10_000 });
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible();
	await page.screenshot({ path: '/tmp/opencode/verifica/post10-expandida.png', fullPage: false });
	const yExpandida = await page.evaluate(() => window.scrollY);
	// Colapsar vuelve a quitar ?post= sin navegar a otra ruta.
	await page.getByRole('button', { name: 'Colapsar' }).click();
	await expect(page.getByLabel('Detalle expandido de la posta')).toHaveCount(0, { timeout: 7_000 });
	expect(page.url()).toContain('/feed');
	expect(page.url()).not.toContain('post=');
	expect(await page.getByLabel('Detalle expandido de la posta').count()).toBe(0);
	const yDespues = await page.evaluate(() => window.scrollY);
	expect(Math.abs(yDespues - yAntes), `scroll conservado (${yAntes}→${yExpandida}→${yDespues})`).toBeLessThan(240);
	// CA-06: sin scroll horizontal a 320.
	await page.setViewportSize({ width: 320, height: 700 });
	await page.waitForFunction(() => window.innerWidth === 320, undefined, { timeout: 5_000 }).catch(() => undefined);
	const desborda = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	expect(desborda, 'sin scroll a 320').toBeLessThanOrEqual(0);
});
