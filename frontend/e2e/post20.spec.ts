// TYPE: Functional
// ROLE: Spec e2e POST-20 (CA-POST-20-01).
// RESPONSIBILITY: Tarjeta con comentarios visibles, navbar triple y sin Estadísticas.
// MAIN OPERATION: Ninguna (spec; siembra por SQL directo + registro por API real).
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

const POST_ID = '20202020-2020-4202-8202-202020202020';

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

/** Entra por API y planta la cookie posta_sid (patrón post15). */
const entrar = async (page: import('@playwright/test').Page, identifier: string): Promise<void> => {
	const { api, base } = apiDe();
	const r = await fetch(`${api}/login`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: base },
		body: JSON.stringify({ identifier, password: 'E2e1234!' })
	});
	if (r.status !== 200) throw new Error(`login API falló con ${r.status} para ${identifier}`);
	const raw = r.headers.getSetCookie().join('; ');
	const sid = /posta_sid=([^;]+)/.exec(raw)?.[1];
	if (!sid) throw new Error('login API no trajo cookie posta_sid');
	await page.context().addCookies([{ name: 'posta_sid', value: sid, domain: '127.0.0.1', path: '/' }]);
};

test('POST-20: comentarios visibles + navbar sin Estadísticas', async ({ page }) => {
	await registrar('e2e_vecino');
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '${POST_ID}', v.id, c.id, '{aviso}', 'POSTVEINTE conversacion visible', 'Cuerpo POSTVEINTE', now()
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
	// Siembra idempotente: limpia los mensajes del post antes de insertar 3.
	psql(`DELETE FROM mensajes WHERE contexto_id = '${POST_ID}'::uuid`);
	psql(`INSERT INTO mensajes (contexto_tipo, contexto_id, author_id, cuerpo, created_at)
		SELECT 'posta', '${POST_ID}'::uuid, v.id, 'Comentario raíz uno POSTVEINTE', now() - interval '2 hours'
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v`);
	psql(`INSERT INTO mensajes (contexto_tipo, contexto_id, author_id, cuerpo, created_at)
		SELECT 'posta', '${POST_ID}'::uuid, v.id, 'Comentario raíz dos POSTVEINTE', now() - interval '1 hour'
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v`);
	psql(`INSERT INTO mensajes (contexto_tipo, contexto_id, author_id, cuerpo, created_at)
		SELECT 'posta', '${POST_ID}'::uuid, v.id, 'Comentario raíz tres POSTVEINTE', now() - interval '30 minutes'
		FROM (SELECT id FROM users WHERE username = 'e2e_vecino' LIMIT 1) v`);
	// Lectura de mensajes exige sesión en el backend: se entra como vecino.
	await entrar(page, 'e2e_vecino');
	await openAt(page, { width: 1366, height: 900 }, '/feed?q=POSTVEINTE');
	const card = page.locator('article.muro-item, article', { hasText: 'POSTVEINTE' }).first();
	await expect(card).toBeVisible({ timeout: 10_000 });
	// 1) Tarjeta muestra comentarios sin expandir (tope 2 + enlace con N).
	await expect(card.getByText('Comentario raíz uno POSTVEINTE')).toBeVisible({ timeout: 10_000 });
	await expect(card.getByText('Comentario raíz dos POSTVEINTE')).toBeVisible();
	await expect(card.getByRole('link', { name: /Ver los 3 comentarios/ })).toBeVisible();
	// 2) Navbar con las 3 secciones.
	await expect(card.getByRole('button', { name: 'Comentarios' })).toBeVisible();
	await expect(card.getByRole('button', { name: 'Métricas' })).toBeVisible();
	await expect(card.getByRole('button', { name: 'Más' })).toBeVisible();
	// 3) Cero "Estadísticas" a la vista en la tarjeta.
	await expect(card.getByText('Estadísticas')).toHaveCount(0);
	await page.screenshot({ path: '/tmp/opencode/verifica/post20-tarjeta.png' });
	// 4) Métricas = gráficos propios (POST-21 aterrizó: ya no hay placeholder).
	await card.getByRole('button', { name: 'Métricas' }).click();
	await expect(card.getByRole('region', { name: 'Métricas del post' })).toBeVisible();
	await page.screenshot({ path: '/tmp/opencode/verifica/post20-metricas.png' });
	// 5) Expandido: navbar triple, conversación y sin Estadísticas.
	await card.getByRole('navigation', { name: 'Secciones de la posta' }).getByRole('button', { name: 'Comentarios' }).click();
	await card.getByRole('link', { name: /Ver los 3 comentarios/ }).click();
	const zona = page.getByLabel('Detalle expandido de la posta');
	await expect(zona).toBeVisible({ timeout: 10_000 });
	await expect(zona.getByRole('button', { name: 'Comentarios' })).toBeVisible();
	await expect(zona.getByText('Estadísticas')).toHaveCount(0);
	await expect(zona.getByText('Comentario raíz tres POSTVEINTE')).toBeVisible({ timeout: 10_000 });
	await page.screenshot({ path: '/tmp/opencode/verifica/post20-expandido.png' });
});
