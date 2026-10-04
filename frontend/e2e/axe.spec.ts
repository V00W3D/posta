// TYPE: Functional
// ROLE: Spec e2e de accesibilidad (INFRA-21): axe sobre pantallas a 390 y 1280.
// RESPONSIBILITY: Fallar ante violaciones serious/critical y solo listar moderate/minor.
// MAIN OPERATION: Ninguna (spec): un caso construido que falla + auditoría de 5 pantallas reales.

import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openAt } from './helpers.ts';
/** Anchos exigidos por la card (celular 390 y escritorio 1280). */
const AXE_VIEWPORTS = [
	{ name: '390', width: 390, height: 844 },
	{ name: '1280', width: 1280, height: 800 }
] as const;

/** Pantallas sin datos: existen siempre tras el setup (UI-02..UI-05, UI-31). */
const STATIC_PATHS = [
	'/feed',
	'/login',
	'/register',
	'/verify',
	'/account-recovery',
	'/terminos',
	'/mapa',
	'/user/e2e_vecino'
] as const;

/**
 * Audita lo visible y separa por impacto: serious/critical fallan,
 * moderate/minor solo se anexan al reporte sin fallar.
 */
const auditPage = async (page: Page, titulo: string): Promise<void> => {
	const results = await new AxeBuilder({ page }).analyze();
	const graves = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
	const leves = results.violations.filter((v) => v.impact !== 'serious' && v.impact !== 'critical');
	for (const v of leves) {
		test.info().annotations.push({ type: 'axe-leve', description: `${titulo}: [${v.impact}] ${v.id} (${v.nodes.length} nodos)` });
	}
	const detalle = graves.map((v) => `${v.id} [${v.impact}]: ${v.help} (${v.nodes.length} nodos)`).join('\n');
	expect(graves, `${titulo}: violaciones graves/críticas:\n${detalle}`).toHaveLength(0);
};

/** CA-INFRA-21-01: un botón sin nombre accesible hace fallar la auditoría. */
test('axe: un botón sin nombre accesible se detecta como grave', async ({ page }) => {
	await page.setContent('<button></button>');
	const results = await new AxeBuilder({ page }).analyze();
	const graves = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
	expect(graves.length, 'un botón vacío debe producir al menos una violación grave').toBeGreaterThan(0);
});

for (const viewport of AXE_VIEWPORTS) {
	for (const path of STATIC_PATHS) {
		/** CA-INFRA-21-02 (parte estática): la pantalla pasa sin graves ni críticas. */
		test(`axe ${viewport.name} ${path} sin graves`, async ({ page }) => {
			await openAt(page, viewport, path);
			await auditPage(page, `${viewport.name} ${path}`);
		});
	}

	/** CA-INFRA-21-02 (detalle con datos): crea una posta y audita su detalle. */
	test(`axe ${viewport.name} detalle de posta sin graves`, async ({ page }) => {
		const api = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
		// Todo por el navegador (el Origin lo pone el frontend solo, como un usuario
		// real): login por API y alta de la posta a auditar. Requiere el usuario
		// sembrado por el setup global (e2e@posta.local / E2e1234!).
		await openAt(page, viewport, '/login');
		const loginStatus = await page.evaluate(async (apiUrl) => {
			const r = await fetch(`${apiUrl}/login`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier: 'e2e@posta.local', password: 'E2e1234!' })
			});
			return r.status;
		}, api);
		expect(loginStatus).toBe(200);
		const creada = await page.evaluate(async (apiUrl) => {
			const rc = await fetch(`${apiUrl}/categorias`, { credentials: 'include' });
			const cj = (await rc.json().catch(() => ({}))) as { categorias?: { slug?: string }[] };
			// Sin ítems obligatorios (plantillas vacías en el seed): evita reglas de negocio.
			const orden = ['alerta_reporte', 'ayuda_mutua', 'propuesta'];
			const slugs = (cj.categorias ?? []).map((c) => c.slug).filter((s): s is string => !!s);
			const slug = orden.find((s) => slugs.includes(s)) ?? slugs[0] ?? 'alerta_reporte';
			const r = await fetch(`${apiUrl}/postas`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ categoria: slug, titulo: 'Posta de accesibilidad', cuerpo: 'Cuerpo para la auditoría axe.' })
			});
			const text = await r.text();
			return { status: r.status, text };
		}, api);
		expect(creada.status, `crear posta para axe: ${creada.text}`).toBe(201);
		const id = (JSON.parse(creada.text) as { id: string }).id;
		await openAt(page, viewport, `/postas/${id}`);
		await auditPage(page, `${viewport.name} /postas/${id}`);
	});

	/** UI-20/UI-22 con sesión: bandeja y guardados sin graves. */
	test(`axe ${viewport.name} mensajes y guardados sin graves`, async ({ page }) => {
		const api = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
		await openAt(page, viewport, '/login');
		const loginStatus = await page.evaluate(async (apiUrl) => {
			const r = await fetch(`${apiUrl}/login`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier: 'e2e@posta.local', password: 'E2e1234!' })
			});
			return r.status;
		}, api);
		expect(loginStatus).toBe(200);
		await openAt(page, viewport, '/mensajes');
		await auditPage(page, `${viewport.name} /mensajes`);
		await openAt(page, viewport, '/guardados');
		await auditPage(page, `${viewport.name} /guardados`);
	});
}
