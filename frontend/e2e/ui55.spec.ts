import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

test('ui55 menu autor sin duplicar', async ({ page }) => {
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '77775555-5555-6555-8555-555555555555', v.id, c.id, '{aviso}', 'UI55 menu autor', 'Cuerpo UI55', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'venta_oferta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
	await openAt(page, { width: 1366, height: 900 }, '/feed?q=UI55');
	await expect(page.locator('article').first()).toBeVisible({ timeout: 7_000 });
	const autor = page.getByRole('button', { name: /Acciones de / }).first();
	await autor.click();
	await expect(page.getByRole('menuitem').first()).toBeVisible({ timeout: 7_000 });
	const items = await page.getByRole('menuitem').allTextContents();
	console.log('AUTOR-MENU=' + JSON.stringify(items));
	await page.screenshot({ path: '/tmp/opencode/verifica/ui55-menu-autor.png' });
	const guardar = await page.getByRole('menuitem', { name: /Guardar/i }).count();
	const silenciar = await page.getByRole('menuitem', { name: /Silenciar/i }).count();
	console.log('GUARDAR=' + guardar + ' SILENCIAR=' + silenciar);
	expect(silenciar).toBe(1);
});
