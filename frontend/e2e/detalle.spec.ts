// TYPE: Functional
// ROLE: Spec e2e del detalle inline POST-10 (CA-UI-08-05).
// RESPONSIBILITY: Redirect /postas/:id → /feed?post= + contenido inline en la tarjeta (región POST-13).
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo, sin rate-limits).
import { execFileSync } from 'node:child_process';
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;

test('detalle inline POST-10', async ({ page }) => {
	const db = process.env['E2E_PG_DB'] ?? 'postgres';
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', db, '-v', 'ON_ERROR_STOP=1', '-c', `INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '33333333-3333-7333-8333-333333333333', v.id, c.id, '{aviso}', 'Bicicleta detalle sobrio', 'Se retira por el centro', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT (id) DO NOTHING`], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
	// POST-10: /postas/:id redirige a /feed?post=:id …
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/postas/33333333-3333-7333-8333-333333333333');
	await page.waitForURL('**/feed?post=33333333-3333-7333-8333-333333333333', { timeout: 10_000 });
	// … y el detalle vive inline en la tarjeta: Estadísticas en Más + autor en su menú (UI-55).
	await expect(page.locator("article, main").first()).toBeVisible({ timeout: 7_000 });
	expect(await page.getByRole('navigation', { name: /migas/i }).count()).toBe(0);
	expect(await page.getByText('Parecidas').count()).toBe(0);
	expect(await page.getByRole('button', { name: 'Registrarse' }).count()).toBe(0);
	expect(await page.getByRole('button', { name: /^Entrar$/ }).count()).toBe(0);
	expect(await page.getByText('POSTA', { exact: true }).count()).toBe(0);
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Respuestas' })).toHaveCount(0);
	await expect(page.getByRole('tab', { name: 'Comentarios' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Comentarios' }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Métricas' }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Más' }).first()).toBeVisible();
	expect(await page.getByRole('heading', { name: 'Estadísticas' }).count()).toBe(0);
	await page.getByRole('button', { name: /Acciones de / }).first().click();
	await expect(page.getByRole('menuitem', { name: 'Ver perfil' }).first()).toBeVisible();
	await page.screenshot({ path: '/tmp/opencode/verifica/post10-redirect-inline.png', fullPage: false });
});
