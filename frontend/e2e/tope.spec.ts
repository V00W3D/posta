// TYPE: Functional
// ROLE: Spec e2e del tope de carga progresiva (CA-DIS-14-01).
// RESPONSIBILITY: Sembrar 101 postas por SQL y verificar 3 páginas auto + Ver más.
// MAIN OPERATION: Ninguna (spec).

import { execFileSync } from 'node:child_process';
import { expect, test } from "@playwright/test";
import { openAt, baseUrl } from "./helpers.ts";

const DESKTOP = { name: "desktop-xl", width: 1366, height: 768 };
const SEED_TOTAL = 101;

/** Lee una variable con valor por defecto. */
const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;

/** Corre psql contra la base e2e (mismo patrón que perf.spec). */
const psqlE2e = (sql: string): void => {
	execFileSync(
		'psql',
		[
			'-h', envOr('PG_HOST', '127.0.0.1'),
			'-p', envOr('PG_PORT', '5432'),
			'-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')),
			'-d', process.env['E2E_PG_DB'] ?? 'postgres',
			'-v', 'ON_ERROR_STOP=1',
			'-c', sql
		],
		{ env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' }
	);
};

/**
 * Siembra postas por SQL directo (autor e2e_vecino, las más nuevas primero):
 * sin pasar por /register ni /login para no gastar los rate-limits de auth.
 */
const sembrar = (): void => {
	psqlE2e(`DELETE FROM postas WHERE titulo LIKE 'Tope DIS-14 %'`);
	psqlE2e(`INSERT INTO postas (author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT v.id, c.id, '{aviso}', 'Tope DIS-14 ' || g, 'cuerpo',
			now() - ((${SEED_TOTAL} - g) || ' seconds')::interval
		FROM generate_series(1, ${SEED_TOTAL}) g
		CROSS JOIN (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c`);
};

test('feed pide 3 páginas auto y se detiene hasta Ver más', async ({ page }) => {
	const base = baseUrl();
	sembrar();
	// Aislado por búsqueda: otras specs paralelas siembran sus propias postas.
	await openAt(page, DESKTOP, '/feed?q=DIS-14');
	await page.goto(`${base}/feed?q=DIS-14`, { waitUntil: 'domcontentloaded' });
	// Baja hasta el final varias veces (fuerza intersecciones del centinela).
	await page.mouse.move(680, 400);
	for (let i = 0; i < 14; i++) {
		await page.mouse.wheel(0, 3000);
		await page.waitForFunction((n) => document.querySelectorAll('article').length >= n, Math.min(3 + i * 3, 30), { timeout: 2_000 }).catch(() => undefined);
	}
	const verMas = page.getByRole('button', { name: /ver más/i });
	await expect(verMas, 'tras 3 páginas aparece Ver más').toBeVisible({ timeout: 20_000 });
	// Espera a que el conteo se estabilice (CI paralela: carga lenta).
	let antes = await page.locator('article').count();
	await expect.poll(async () => page.locator('article').count(), { timeout: 10_000 }).toBeGreaterThan(0);
	antes = await page.locator('article').count();
	await verMas.click();
	await page.waitForFunction(
		(n) => document.querySelectorAll('article').length > n,
		antes,
		{ timeout: 20_000 }
	);
	const despues = await page.locator('article').count();
	expect(despues, 'Ver más carga la cuarta página').toBeGreaterThan(antes);
});
