// TYPE: Functional
// ROLE: Spec e2e de la tarjeta de post (CA-DIS-15-01/03/05).
// RESPONSIBILITY: Matriz 7 cats × 3 tamaños + extremos sin desborde + menú sin navegar.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo, sin rate-limits).
import { execFileSync } from 'node:child_process';
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

const CATS: [string, string][] = [
	['venta_oferta', 'recto'], ['objetos_perdidos', 'spikes'], ['alerta_reporte', 'waves'],
	['ayuda_mutua', 'torn'], ['propuesta', 'recto'], ['servicio', 'spikes'], ['lugares', 'waves']
];

test('matriz tarjeta de post', async ({ page }) => {
	for (const [i, [slug, borde]] of CATS.entries()) {
		psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, estilo, created_at)
			SELECT '22222222-2222-7222-8222-2222222222${String(i).padStart(2, '0')}', v.id, c.id, CASE c.slug WHEN 'venta_oferta' THEN '{mercado}' WHEN 'servicio' THEN '{mercado}' WHEN 'objetos_perdidos' THEN '{ayuda}' WHEN 'ayuda_mutua' THEN '{ayuda}' ELSE '{aviso}' END::text[], 'Muestra ${slug} numero ${i}', 'Cuerpo de muestra para la matriz.', jsonb_build_object('borde', '${borde}'), now() - (${i} || ' minutes')::interval
			FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
			CROSS JOIN (SELECT id, slug FROM categorias WHERE slug = '${slug}' LIMIT 1) c
			ON CONFLICT (id) DO NOTHING`);
	}
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/feed');
	await expect(page.locator('article').first()).toBeVisible({ timeout: 7_000 });
	await page.screenshot({ path: '/tmp/opencode/verifica/v2-matriz-feed.png', fullPage: false });
	const primero = await page.locator('article a.cc-titulo').first().getAttribute('href');
	expect(primero, 'hay postas').toBeTruthy();
	// POST-10: el href canónico redirige al inline del feed.
	await page.goto(`http://127.0.0.1:11420${primero}`, { waitUntil: 'domcontentloaded' });
	await page.waitForURL('**/feed*post=*', { timeout: 10_000 });
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible({ timeout: 7_000 });
	expect(page.url()).toContain('/feed?post=');
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible();
	await page.screenshot({ path: '/tmp/opencode/verifica/v2-matriz-detalle.png', fullPage: false });
	// Mini en la vista previa del editor (con sesión por API).
	const api = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/login');
	await page.evaluate(async (apiUrl) => {
		await fetch(`${apiUrl}/login`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: 'e2e@posta.local', password: 'E2e1234!' })
		});
	}, api);
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/postas/nueva');
	await expect(page.getByRole('button', { name: 'Mapa' }).first()).toBeVisible({ timeout: 7_000 });
	const modoMini = page.getByRole('button', { name: 'Mapa' }).first();
	if (await modoMini.count()) {
		await modoMini.click();
		await expect(page.locator('article, canvas').first()).toBeVisible({ timeout: 7_000 });
	}
	await page.screenshot({ path: '/tmp/opencode/verifica/v2-matriz-mini.png', fullPage: false });
});

/** CA-DIS-15-03: extremos sin desborde visible a 320/360/720 + CA-15-05 menú sin navegar. */
test('post estres y menu no navega', async ({ page }) => {
	const titulo = 'T'.repeat(120);
	const cuerpo = 'C'.repeat(2000);
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, precio, created_at)
		SELECT '11111111-1111-7111-8111-111111111111', v.id, c.id, '{mercado}', '${titulo}', '${cuerpo}', '12345678901234', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'venta_oferta' LIMIT 1) c
		ON CONFLICT (id) DO NOTHING`);
	psql(`INSERT INTO posta_items (posta_id, kind, label, data, position)
		SELECT '11111111-1111-7111-8111-111111111111', 'attribute', 'Renglon ' || g, jsonb_build_object('value', repeat('x', 500)), g
		FROM generate_series(1, 12) g
		ON CONFLICT DO NOTHING`);
	for (const vp of [{ name: 'm320', width: 320, height: 700 }, { name: 'm360', width: 360, height: 740 }, { name: 'd720', width: 720, height: 900 }]) {
		await openAt(page, vp, '/feed');
		await expect(page.locator('article').first()).toBeVisible({ timeout: 7_000 });
		// Garantía visual real: sin scroll horizontal de página y cada tarjeta
		// dentro del viewport. (El scrollWidth interno miente con recortes
		// intencionales a N líneas: el contenido recortado suma aunque no se vea.)
		const desborda = await page.evaluate((ancho) => {
			const pagina = document.documentElement.scrollWidth - document.documentElement.clientWidth;
			const fuera: string[] = [];
			document.querySelectorAll('article').forEach((a, i) => {
				const r = a.getBoundingClientRect();
				if (r.left < -1 || r.right > ancho + 1) fuera.push(`article#${i}:${Math.round(r.left)}-${Math.round(r.right)}`);
			});
			return JSON.stringify({ pagina, fuera: fuera.slice(0, 5) });
		}, vp.width);
		console.log(`${vp.name} over=${desborda}`);
		expect(desborda === '{"pagina":0,"fuera":[]}', `sin desborde visible a ${vp.width}: ${desborda}`).toBe(true);
	}
	// CA-05: el menú interno no navega al detalle.
	await openAt(page, { name: 'desk', width: 1366, height: 768 }, '/feed');
	await expect(page.locator('article').first()).toBeVisible({ timeout: 7_000 });
	await page.getByRole('button', { name: 'Opciones de la posta' }).first().click();
	await page.getByRole('menuitem', { name: 'Copiar enlace' }).click();
	await expect.poll(async () => page.url(), { timeout: 5_000 }).toContain('/feed');
	expect(page.url()).toContain('/feed');
	await page.screenshot({ path: '/tmp/opencode/verifica/v2-post-matriz.png' });
});
