// TYPE: Functional
// ROLE: Spec e2e UI-50 (CA-UI-50-01/02/03).
// RESPONSIBILITY: Foto rota compacta, precio dentro, textos sin desborde.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo).
import { execFileSync } from 'node:child_process';
import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

test('ui50 foto-rota precio-dentro texto-largo', async ({ page }) => {
	const titulo = 'UI50 ' + 'Título largo que debería envolver sin romper la tarjeta '.repeat(4);
	const cuerpo = 'UI50 ' + 'Cuerpo largo con palabra normal '.repeat(80) + 'palabrasupermegalarga'.repeat(6);
	// Foto intencionalmente rota (404) + precio + textos largos.
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, foto, precio, created_at)
		SELECT '55555555-5555-7555-8555-555555555555', v.id, c.id, '{mercado}', '${titulo.replace(/'/g, "''")}', '${cuerpo.replace(/'/g, "''")}', '/medios/no-existe-ui50.jpg', '120000', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'venta_oferta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET foto = EXCLUDED.foto, precio = EXCLUDED.precio, titulo = EXCLUDED.titulo, cuerpo = EXCLUDED.cuerpo`);
	for (const vp of [{ name: 'm320', width: 320, height: 700 }, { name: 'm390', width: 390, height: 780 }, { name: 'desk', width: 1366, height: 768 }]) {
		await openAt(page, vp, '/feed');
		await expect(page.locator("article, main").first()).toBeVisible({ timeout: 7_000 });
		// CA-01: la foto rota se vuelve recuadro compacto (no hueco gigante).
		const fotoErr = await page.evaluate(() => {
			const cards = [...document.querySelectorAll('article')];
			const card = cards.find((a) => a.textContent?.includes('UI50')) ?? cards[0];
			if (!card) return 'sin-card';
			const box = card.querySelector('.ci-foto-error') as HTMLElement | null;
			if (!box) return 'sin-recuadro';
			const r = box.getBoundingClientRect();
			return JSON.stringify({ h: Math.round(r.height), w: Math.round(r.width) });
		});
		console.log(`${vp.name} foto=${fotoErr}`);
		expect(fotoErr.includes('sin-recuadro'), `foto rota→recuadro a ${vp.width}: ${fotoErr}`).toBe(false);
		const h = JSON.parse(fotoErr).h as number;
		expect(h < 400, `recuadro compacto (<400px), fue ${h}`).toBe(true);
		// CA-02: precio dentro de la tarjeta.
		const precio = await page.evaluate(() => {
			const cards = [...document.querySelectorAll('article')];
			const card = cards.find((a) => a.textContent?.includes('UI50')) as HTMLElement ?? document.querySelector('article') as HTMLElement;
			const p = card.querySelector('.cd-clave') as HTMLElement | null;
			if (!p) return 'sin-precio';
			const cr = card.getBoundingClientRect();
			const pr = p.getBoundingClientRect();
			const dentro = pr.left >= cr.left - 2 && pr.right <= cr.right + 2 && pr.top >= cr.top - 2 && pr.bottom <= cr.bottom + 2;
			return JSON.stringify({ dentro, t: p.textContent?.slice(0, 20) });
		});
		console.log(`${vp.name} precio=${precio}`);
		expect(precio.includes('"dentro":true'), `precio dentro a ${vp.width}: ${precio}`).toBe(true);
		// CA-03: sin desborde.
		const desborda = await page.evaluate(() => {
			const cards = [...document.querySelectorAll('article')];
			const card = cards.find((a) => a.textContent?.includes('UI50')) as HTMLElement | undefined;
			if (!card) return 'sin-card';
			const limite = card.clientWidth + 2;
			const out: string[] = [];
			for (const el of card.querySelectorAll('*')) {
				const htm = el as HTMLElement;
				if (htm.classList.contains('sr-only') || htm.getAttribute('aria-hidden') === 'true') continue;
				const pos = getComputedStyle(htm).position;
				if (pos === 'absolute' || pos === 'fixed') continue;
				// El recorte intencional (line-clamp) no cuenta: solo falla si
				// el contenido supera el ancho de la tarjeta.
				if (htm.scrollWidth > limite) out.push(`${htm.tagName}.${String(htm.className).slice(0, 30)}:${htm.scrollWidth - limite}`);
			}
			return JSON.stringify(out.slice(0, 5));
		});
		console.log(`${vp.name} over=${desborda}`);
		expect(desborda === '[]', `sin desborde a ${vp.width}: ${desborda}`).toBe(true);
		await page.screenshot({ path: `/tmp/opencode/verifica/ui50-${vp.name}.png` });
	}
});
