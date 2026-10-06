// TYPE: Functional
// ROLE: Spec e2e POST-15 reacciones con emoji (CA-POST-15-01).
// RESPONSIBILITY: Reacciono sin comentar y comento sin reaccionar; otro usuario no ve quién; el autor sí.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo + registro por API real).
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

const POST_ID = '15151515-1515-4151-8151-151515151515';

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
 * `posta_sid` plantada en el contexto (misma que pone el login UI; las
 * cookies no distinguen puertos en 127.0.0.1). Pisar la cookie cambia de
 * usuario sin pasar por /login (el helper signInAs no calza con las
 * etiquetas actuales del formulario).
 */
const entrar = async (page: Page, identifier: string): Promise<void> => {
	const { api, base } = apiDe();
	const r = await fetch(`${api}/login`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: base },
		body: JSON.stringify({ identifier, password: 'E2e1234!' })
	});
	if (r.status !== 200) throw new Error(`login API falló con ${r.status} para ${identifier}: ${(await r.text()).slice(0, 200)}`);
	const raw = r.headers.getSetCookie().join('; ');
	const sid = /posta_sid=([^;]+)/.exec(raw)?.[1];
	if (!sid) throw new Error('login API no trajo cookie posta_sid');
	await page.context().addCookies([{ name: 'posta_sid', value: sid, domain: '127.0.0.1', path: '/' }]);
};

test('reacciones POST-15: sin comentar, sin reaccionar, privacidad de autor', async ({ page }) => {
	await registrar('e2e_vecino');
	await registrar('e2e_autor15');
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '${POST_ID}', v.id, c.id, '{aviso}', 'REACCIONES post quince', 'Cuerpo REACCIONES', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_autor15' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
	// Vecino: reacciona SIN comentar (e2e_vecino lo siembra el setup global).
	await entrar(page, 'e2e_vecino');
	await openAt(page, { width: 1366, height: 900 }, `/feed?post=${POST_ID}`);
	const zona = page.getByLabel('Detalle expandido de la posta');
	await expect(zona).toBeVisible({ timeout: 10_000 });
	await zona.getByRole('button', { name: /Reaccionar \(/ }).click();
	const corazon = zona.getByRole('button', { name: /Reaccionar con ❤️/ });
	await expect(corazon).toBeVisible();
	await corazon.click();
	await expect(zona.getByRole('button', { name: /Mi reacción ❤️, 1 en total/ })).toBeVisible({ timeout: 10_000 });
	// Vecino: comenta SIN reaccionar de nuevo (el comentario no toca reacciones).
	// El detalle expandido muestra la conversación abierta (colapsable={false}).
	await expect(zona.getByPlaceholder('Escribir algo...')).toBeVisible({ timeout: 10_000 });
	await zona.getByPlaceholder('Escribir algo...').fill('Comentario sin reacción quince');
	await zona.getByRole('button', { name: 'Enviar' }).click();
	await expect(zona.getByText('Comentario sin reacción quince')).toBeVisible({ timeout: 10_000 });
	// Otro usuario (vecino) ve conteos pero NO quién (UI + API 403).
	await expect(zona.getByLabel(/Quiénes reaccionaron/)).toHaveCount(0);
	const apiBase = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
	const vedado = await page.evaluate(
		async ({ api, postId }: { api: string; postId: string }) => {
			const r = await fetch(`${api}/postas/${postId}/reacciones?detalle=reactors`, { credentials: 'include' });
			return r.status;
		},
		{ api: apiBase, postId: POST_ID }
	);
	expect(vedado).toBe(403);
	// Ruleta: emoji fuera de la lista cerrada es 400.
	const ruleta = await page.evaluate(
		async ({ api, postId }: { api: string; postId: string }) => {
			const r = await fetch(`${api}/postas/${postId}/reaccion`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ emoji: '🦄' })
			});
			return r.status;
		},
		{ api: apiBase, postId: POST_ID }
	);
	expect(ruleta).toBe(400);
	await page.screenshot({ path: '/tmp/opencode/verifica/post15-reaccion-vecino.png' });
	// Autor: ve quién reaccionó.
	await entrar(page, 'e2e_autor15@posta.local');
	await openAt(page, { width: 1366, height: 900 }, `/feed?post=${POST_ID}`);
	const zonaAutor = page.getByLabel('Detalle expandido de la posta');
	await expect(zonaAutor).toBeVisible({ timeout: 10_000 });
	const reactors = zonaAutor.getByLabel(/Quiénes reaccionaron/);
	await expect(reactors).toBeVisible({ timeout: 20_000 });
	await expect(reactors).toContainText('@e2e_vecino');
	await expect(reactors).toContainText('❤️');
	await page.screenshot({ path: '/tmp/opencode/verifica/post15-reacciones-autor.png' });
});
