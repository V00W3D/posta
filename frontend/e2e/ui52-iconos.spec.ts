import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
// TYPE: Functional
// ROLE: Spec e2e UI-52 enmienda iconografia pura.
// RESPONSIBILITY: Fila de iconos por propiedad, sin letras, con leyenda.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo).
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

test('iconos puros multi-propiedad', async ({ page }) => {
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '66665555-5555-6555-8555-555555555555', v.id, c.id, '{mercado,ayuda,aviso}', 'ICONOS todas las props', 'Cuerpo ICONOS', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'venta_oferta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET propiedades = EXCLUDED.propiedades, titulo = EXCLUDED.titulo`);
	await openAt(page, { width: 1366, height: 900 }, '/feed?q=ICONOS');
	await expect(page.locator("article, main").first()).toBeVisible({ timeout: 7_000 });
	const n = await page.evaluate(() => {
		const cards = [...document.querySelectorAll('article')];
		const card = cards.find((a) => a.textContent?.includes('ICONOS')) ?? cards[0];
		if (!card) return { filas: -1, iconos: -1, letras: -1 };
		const fila = card.querySelector('.cc-propiedades');
		return {
			filas: card.querySelectorAll('.cc-propiedades').length,
			iconos: fila?.querySelectorAll('svg').length ?? 0,
			letras: card.querySelectorAll('.cc-insignia').length
		};
	});
	console.log('ICONOS=' + JSON.stringify(n));
	expect(n.letras).toBe(0);
	expect(n.filas).toBe(1);
	expect(n.iconos).toBe(3);
	await page.screenshot({ path: '/tmp/opencode/verifica/ui52-iconos.png' });
});
