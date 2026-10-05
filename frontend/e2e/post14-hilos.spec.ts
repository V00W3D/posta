// TYPE: Functional
// ROLE: Spec e2e POST-14 hilos anidados (CA-POST-14-01 y CA-POST-14-02).
// RESPONSIBILITY: Responder anida bajo el padre; hilo de 10 niveles legible con tope y colapso.
// MAIN OPERATION: Ninguna (spec; siembra usuarios por API y mensajes encadenados por API real).
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { openAt } from './helpers.ts';

const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;
const DB = process.env['E2E_PG_DB'] ?? 'postgres';
const psql = (sql: string): void => {
	execFileSync('psql', ['-h', envOr('PG_HOST', '127.0.0.1'), '-p', envOr('PG_PORT', '5432'), '-U', envOr('PG_USER', envOr('TEST_PG_USER', 'posta')), '-d', DB, '-v', 'ON_ERROR_STOP=1', '-c', sql], { env: { ...process.env, PGPASSWORD: envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026')) }, stdio: 'pipe' });
};

const POST_ID = '14141414-1414-4141-8141-141414141414';
const POST_OTRA = '14141414-1414-4141-8141-141414141415';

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

/** Login por API que devuelve la cookie lista para reenviar. */
const sidDe = async (identifier: string): Promise<string> => {
	const { api, base } = apiDe();
	const r = await fetch(`${api}/login`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: base },
		body: JSON.stringify({ identifier, password: 'E2e1234!' })
	});
	if (r.status !== 200) throw new Error(`login API falló con ${r.status} para ${identifier}`);
	const sid = /posta_sid=([^;]+)/.exec(r.headers.getSetCookie().join('; '))?.[1];
	if (!sid) throw new Error('login API no trajo cookie posta_sid');
	return `posta_sid=${sid}`;
};

/** Publica un mensaje por API real (padre opcional); devuelve id y status. */
const publicar = async (
	sid: string,
	postId: string,
	cuerpo: string,
	parent_id?: string
): Promise<{ status: number; id: string }> => {
	const { api, base } = apiDe();
	const r = await fetch(`${api}/postas/${postId}/mensajes`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: base, cookie: sid },
		body: JSON.stringify(parent_id ? { cuerpo, parent_id } : { cuerpo })
	});
	let id = '';
	try {
		id = ((await r.clone().json()) as { mensaje?: { id?: string } }).mensaje?.id ?? '';
	} catch { /* error sin cuerpo parseable */ }
	return { status: r.status, id };
};

/**
 * Entra con un usuario ya registrado: POST /login del lado Node y cookie
 * `posta_sid` plantada en el contexto (misma que pone el login UI).
 */
const entrar = async (page: Page, identifier: string): Promise<void> => {
	const sid = await sidDe(identifier);
	const value = sid.split('=')[1] ?? '';
	await page.context().addCookies([{ name: 'posta_sid', value, domain: '127.0.0.1', path: '/' }]);
};

const sembrarPosta = (id: string, titulo: string, autor: string): void => {
	psql(`INSERT INTO postas (id, author_id, categoria_id, propiedades, titulo, cuerpo, created_at)
		SELECT '${id}', v.id, c.id, '{aviso}', '${titulo}', 'Cuerpo ${titulo}', now()
		FROM (SELECT id FROM users WHERE username = '${autor}' LIMIT 1) v
		CROSS JOIN (SELECT id FROM categorias WHERE slug = 'propuesta' LIMIT 1) c
		ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo`);
};

test('hilos POST-14: responder anida y el hilo de 10 niveles se lee sin scroll horizontal', async ({
	page
}) => {
	const usuarios = Array.from({ length: 10 }, (_, i) => `e2e_hilo${i + 1}`);
	for (const u of usuarios) await registrar(u);
	sembrarPosta(POST_ID, 'HILOS post catorce', 'e2e_hilo1');
	sembrarPosta(POST_OTRA, 'HILOS otra posta', 'e2e_hilo1');
	// Hilo encadenado usuario1→…→usuario10 por API real (CA-POST-14-01).
	const sids = await Promise.all(usuarios.map((u) => sidDe(u)));
	let padre = (await publicar(sids[0]!, POST_ID, 'Nivel 1 raíz del hilo')).id;
	expect(padre).not.toBe('');
	for (let nivel = 2; nivel <= 10; nivel++) {
		const out = await publicar(sids[nivel - 1]!, POST_ID, `Nivel ${nivel} responde al anterior`, padre);
		expect(out.status).toBe(201);
		padre = out.id;
	}
	// Padre de otra posta: 400 con campo parent_id.
	const ajeno = await publicar(sids[0]!, POST_ID, 'Padre ajeno', '00000000-0000-4000-8000-000000000000');
	expect([400, 404]).toContain(ajeno.status);
	const otra = await publicar(sids[0]!, POST_OTRA, 'Mensaje en otra posta');
	const cruzado = await publicar(sids[0]!, POST_ID, 'Padre de otra posta', otra.id);
	expect(cruzado.status).toBe(400);
	// UI: el nivel 10 existe con profundidad anidada y la rama colapsa (CA-POST-14-02).
	await entrar(page, 'e2e_hilo1');
	await openAt(page, { width: 360, height: 800 }, `/feed?post=${POST_ID}`);
	const zona = page.getByLabel('Detalle expandido de la posta');
	await expect(zona).toBeVisible({ timeout: 10_000 });
	await zona.getByRole('button', { name: /comentarios/i }).first().click();
	const conversacion = zona.getByLabel('Mensajes de la conversación');
	await expect(conversacion.getByText('Nivel 10 responde al anterior')).toBeVisible({
		timeout: 15_000
	});
	const raiz = conversacion.locator('[data-message-id]').first();
	const profundidadMax = await conversacion
		.locator('[data-depth]')
		.evaluateAll((els) => Math.max(...els.map((e) => Number(e.getAttribute('data-depth') ?? 0))));
	expect(profundidadMax).toBeGreaterThanOrEqual(9);
	// Sin scroll horizontal a 360 px (sangría con tope).
	const desborda = await conversacion.evaluate((el) => el.scrollWidth - el.clientWidth);
	expect(desborda).toBeLessThanOrEqual(1);
	await page.screenshot({ path: '/tmp/opencode/verifica/post14-hilo-10-niveles.png' });
	// Colapso por rama: ocultar esconde los hijos y muestra "N respuestas".
	const primerOcultar = conversacion.getByRole('button', { name: 'Ocultar respuestas' }).first();
	await expect(primerOcultar).toBeVisible();
	await primerOcultar.click();
	await expect(conversacion.getByText('Nivel 10 responde al anterior')).toHaveCount(0);
	const respuestas = conversacion.getByRole('button', { name: /respuestas/ }).first();
	await expect(respuestas).toBeVisible();
	await respuestas.click();
	await expect(conversacion.getByText('Nivel 10 responde al anterior')).toBeVisible();
	await page.screenshot({ path: '/tmp/opencode/verifica/post14-hilo-colapso.png' });
	// Responder por burbuja anida (inline con destinatario).
	const burbujas = conversacion.locator('[data-message-id]');
	await burbujas.first().getByRole('button', { name: 'Responder a este mensaje' }).click();
	await expect(zona.getByText(/Respondiendo a/)).toBeVisible();
	await zona.getByRole('textbox', { name: 'Escribir algo' }).fill('Respuesta UI al hilo catorce');
	await zona.getByRole('button', { name: 'Enviar' }).click();
	await expect(conversacion.getByText('Respuesta UI al hilo catorce')).toBeVisible({
		timeout: 10_000
	});
	await expect(raiz).toBeVisible();
});
