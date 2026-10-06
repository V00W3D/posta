import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

test('ui60 todas las tarjetas y menus', async ({ page }) => {
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '60606060-6060-6560-8650-606060606060', v.id, c.id, '{mercado,ayuda}', 'UI60 mercado y ayuda', 'Cuerpo UI60', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'venta_oferta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
	for (const vp of [{ name: '1366', width: 1366, height: 900 }, { name: '390', width: 390, height: 844 }]) {
		await openAt(page, vp, '/feed?q=UI60');
		await page.locator('article', { hasText: 'UI60' }).first().waitFor({ timeout: 10_000 });
		const orden = await page.evaluate(() => {
			const card = [...document.querySelectorAll('article')].find((a) => a.textContent?.includes('UI60'));
			if (!card) return { hallada: false };
			const r = (sel: string): number => card.querySelector(sel)?.getBoundingClientRect().x ?? -1;
			return {
				hallada: true,
				avatar: r('[data-zona="autor"]'),
				iconos: r('[data-zona="iconos"]'),
				mas: r('[data-zona="mas"]'),
				fecha: card.textContent?.match(/\d{2}\/\d{2}\/\d{4} - \S+/)?.[0] ?? 'sin-fecha'
			};
		});
		console.log(`UI60-${vp.name}=` + JSON.stringify(orden));
		expect(orden.hallada).toBe(true);
		await page.screenshot({ path: `/tmp/opencode/verifica/ui60-todas-${vp.name}.png` });
	}
	const tres = page.getByRole('button', { name: 'Opciones de la posta' }).first();
	await tres.click();
	await page.getByRole('menuitem').first().waitFor({ timeout: 10_000 });
	await page.screenshot({ path: '/tmp/opencode/verifica/ui60-menu-tres.png' });
	const items = await page.getByRole('menuitem').count();
	console.log('MENU-ITEMS=' + items);
	expect(items).toBeGreaterThan(0);
});
