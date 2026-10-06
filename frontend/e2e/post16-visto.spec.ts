// TYPE: Functional
// ROLE: Spec e2e POST-16 visto realista solo para el autor (CA-POST-16-01).
// RESPONSIBILITY: Ver post con sesión registra el visto; otro usuario no lo lista (403); el autor sí.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo + dwell real en UI + API real).
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

const POST_ID = '16161616-1616-4161-8161-161616161616';

const apiDe = (): { api: string; base: string } => ({
	api: process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081',
	base: process.env['E2E_BASE_URL'] ?? 'http://127.0.0.1:11420'
});

/** Registra el usuario si falta (409 = ya existe, se sigue). */
const registrar = async (username: string): Promise<void> => {
	const { api, base } = apiDe();
	const reg = await fetch(`${api}/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: base },
		body: JSON.stringify({
			username,
			email: `${username}@posta.local`,
			password: 'E2e1234!',
			first_name: 'E2e',
			last_names: ['Prueba'],
			acepta_terminos: true,
			mayor_13: true
		})
	}).catch(() => undefined);
	if (reg && reg.status !== 201 && reg.status !== 409)
		throw new Error(`register falló con ${reg.status} para ${username}: ${(await reg.text()).slice(0, 300)}`);
};

/**
 * Entra con un usuario ya registrado: POST /login del lado Node y cookie
 * `posta_sid` plantada en el contexto. Pisar la cookie cambia de usuario
 * sin pasar por /login.
 */
const entrar = async (page: Page, identifier: string): Promise<void> => {
	const { api } = apiDe();
	const r = await fetch(`${api}/login`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:11420' },
		body: JSON.stringify({ identifier, password: 'E2e1234!' })
	});
	if (r.status !== 200) throw new Error(`login API falló con ${r.status} para ${identifier}: ${(await r.text()).slice(0, 200)}`);
	const raw = r.headers.getSetCookie().join('; ');
	const sid = /posta_sid=([^;]+)/.exec(raw)?.[1];
	if (!sid) throw new Error('login API no trajo cookie posta_sid');
	await page.context().addCookies([{ name: 'posta_sid', value: sid, domain: '127.0.0.1', path: '/' }]);
};

test('visto POST-16: dwell con sesión registra; solo el autor lista', async ({ page }) => {
	test.setTimeout(120_000);
	await registrar('e2e_vecino16');
	await registrar('e2e_autor16');
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '${POST_ID}', v.id, c.id, '{aviso}', 'VISTO post dieciseis', 'Cuerpo VISTO', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_autor16' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
	psql(`DELETE FROM posta_interacciones WHERE posta_id = '${POST_ID}' AND tipo = 'visto'`);
	const { api } = apiDe();
	// Vecino con sesión: abre el detalle y permanece visible (dwell 3s del observer).
	// La promesa se crea ANTES de navegar: bajo carga el POST puede vencer
	// durante los asserts y un waiter tardío lo pierde.
	const vistoPost = page.waitForResponse((r) => r.url().includes(`/postas/${POST_ID}/seen`) && r.request().method() === 'POST', { timeout: 60_000 });
	await entrar(page, 'e2e_vecino16');
	await openAt(page, { width: 1366, height: 900 }, `/feed?post=${POST_ID}`);
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible({ timeout: 10_000 });
	// Nadie más ve nada: el vecino no ve lista de quiénes.
	await expect(page.getByLabel(/Quiénes vieron/)).toHaveCount(0);
	// Dwell real: el POST del visto (evento, no plazo fijo).
	await vistoPost;
	await page.screenshot({ path: '/tmp/opencode/verifica/post16-visto-vecino.png' });
	// Otro usuario no lista (403) aunque el visto ya se registró.
	const vedado = await page.evaluate(
		async ({ apiUrl, postId }: { apiUrl: string; postId: string }) => {
			const r = await fetch(`${apiUrl}/postas/${postId}/seen`, { credentials: 'include' });
			return r.status;
		},
		{ apiUrl: api, postId: POST_ID }
	);
	expect(vedado).toBe(403);
	// Autor: lista el visto del vecino (UI + API).
	await entrar(page, 'e2e_autor16@posta.local');
	await openAt(page, { width: 1366, height: 900 }, `/feed?post=${POST_ID}`);
	await expect(page.getByLabel('Detalle expandido de la posta')).toBeVisible({ timeout: 10_000 });	const lista = await page.evaluate(
		async ({ apiUrl, postId }: { apiUrl: string; postId: string }) => {
			const r = await fetch(`${apiUrl}/postas/${postId}/seen`, { credentials: 'include' });
			return { status: r.status, body: r.status === 200 ? await r.json() : null };
		},
		{ apiUrl: api, postId: POST_ID }
	);
	expect(lista.status).toBe(200);
	expect(lista.body.viewers).toContain('e2e_vecino16');
	// Los vistos viven en la pestaña Métricas (analítica del autor).
	const zona16 = page.getByLabel('Detalle expandido de la posta');
	await zona16.getByRole('button', { name: 'Métricas' }).click();
	const visto = page.getByLabel(/Quiénes vieron/);
	await expect(visto).toBeVisible({ timeout: 10_000 });
	await expect(visto).toContainText('@e2e_vecino16', { timeout: 20_000 });
	await page.screenshot({ path: '/tmp/opencode/verifica/post16-visto-autor.png' });
});
