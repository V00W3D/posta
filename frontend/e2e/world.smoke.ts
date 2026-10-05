// TYPE: Functional
// ROLE: Smoke E2E: feed + sesión (registro, login, publicar, logout) contra API real
// RESPONSIBILITY: Verificar punta a punta que / y /feed cargan y que un vecino nuevo se registra, entra, publica y sale por UI
// MAIN OPERATION: main(): abre Chromium, corre 7 aserciones y sale distinto de cero si alguna falla
// Uso: BASE_URL=http://127.0.0.1:1420 API_URL=http://127.0.0.1:8081 bun run e2e:smoke
// (los servidores los levanta quien lo invoca, igual que el job `e2e` de CI).
// Limpieza: la posta creada se borra vía DELETE /postas/{id}; el user demo
// (e2e_<timestamp>) no tiene endpoint de borrado y se purga por SQL en CI si hace falta.
import { chromium, type Locator, type Page } from 'playwright-core';

const BASE = process.env['BASE_URL'] ?? 'http://127.0.0.1:1420';
const API = process.env['API_URL'] ?? 'http://127.0.0.1:8081';
const TIMEOUT = 30_000;

let fallas = 0;

// Informa pass/fail de una aserción y cuenta las fallas para el código de salida.
async function check(nombre: string, fn: () => Promise<void>): Promise<void> {
	try {
		await fn();
		console.log(`  ok — ${nombre}`);
	} catch (e) {
		fallas += 1;
		console.error(`  FALLO — ${nombre}: ${e instanceof Error ? e.message : String(e)}`);
	}
}

// El frente hidrata tarde en dev (primer compilado): un click pre-hidratación
// dispara el submit nativo y la hidratación pisa los valores ya tipeados.
// Se espera red quieta y se re-chequea lo tipeado antes de seguir.
async function ir(page: Page, ruta: string): Promise<void> {
	await page.goto(BASE + ruta, { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
	// Tras el login el feed puede seguir pidiendo:
	// se intenta quietud y se sigue igual; `rellenar` verifica hidratación.
	try {
		await page.waitForLoadState('networkidle', { timeout: 5_000 });
	} catch {
		await page.waitForFunction(() => document.readyState === 'complete', undefined, { timeout: 5_000 }).catch(() => undefined);
	}
}

async function rellenar(campo: Locator, valor: string): Promise<void> {
	for (let intento = 0; intento < 3; intento++) {
		await campo.fill(valor);
		await campo.page().waitForFunction((v) => (document.activeElement as HTMLInputElement)?.value === v, valor, { timeout: 2_000 }).catch(() => undefined);
		if ((await campo.inputValue()) === valor) return;
	}
	throw new Error('el campo no retiene el valor (hidratación tardía)');
}

async function main(): Promise<void> {
	console.log(`[e2e:smoke] BASE=${BASE} API=${API}`);
	const browser = await chromium.launch();
	// Nombres únicos por corrida (el backend no tiene borrado de users:
	// la posta se borra por API y el user se purga por SQL si hace falta).
	const sello = Date.now();
	const username = `e2e_${sello}`;
	const email = `e2e_${sello}@barrio.test`;
	const password = 'Aa1!vecino';
	const titulo = `Posta e2e ${sello}`;
	let postaId = '';
	try {
		const page = await browser.newPage();

		// (a) La raíz redirige al feed (sin landing).
		await check('/ redirige a /feed', async () => {
			await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.waitForURL('**/feed', { timeout: TIMEOUT });
		});


		// (c) El feed carga y la API real responde el feed (entra al navegador).
		await check('feed /feed carga y la API responde el feed', async () => {
			const respuestaApi = page.waitForResponse(
				(r) => r.url().includes('/feed') && r.request().method() === 'GET',
				{ timeout: TIMEOUT }
			);
			await page.goto(BASE + '/feed', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.getByRole('heading', { name: 'Feed' }).first().waitFor({ timeout: TIMEOUT });
			const res = await respuestaApi;
			if (res.status() !== 200) throw new Error(`feed devolvió ${res.status()}`);
		});


		// Salud de la API real.
		await check('API GET / responde 200', async () => {
			const res = await page.request.get(API + '/');
			if (res.status() !== 200) throw new Error(`GET / devolvió ${res.status()}`);
		});

		// (d1) Registro por UI: /register crea la cuenta y muestra éxito propio.
		await check('register por UI crea la cuenta', async () => {
			await ir(page, '/register');
			await rellenar(page.getByLabel('Usuario'), username);
			await rellenar(page.getByLabel('Email'), email);
			// Ojo: `getByLabel('Contraseña')` también matchea el botón
			// "Mostrar contraseña" del PasswordField: se usa el input por tipo.
			await rellenar(page.locator('form input[type="password"]').first(), password);
			await rellenar(page.getByLabel('Repetí la contraseña'), password);
			// Ojo: el asterisco de requerido integra el nombre accesible
			// ("Nombre *") y "nombres" es subcadena de "Segundos nombres":
			// se ancla al inicio para no ambiguar.
			await rellenar(page.getByLabel(/^Nombre/), 'E2e');
			await rellenar(page.getByLabel(/^Apellidos/), 'Tester');
			// LEG-01: sin las dos casillas el registro no se envía.
			await page.getByLabel(/Acepto los Términos/).check();
			await page.getByLabel(/13 años o más/).check();
			await page.getByRole('button', { name: 'Crear cuenta' }).click();
			await page.getByRole('status').getByText('¡Cuenta creada!').first().waitFor({ timeout: TIMEOUT });
		});

		// (d2) Login por UI: /login entra y vuelve al feed con saludo propio.
		// Ojo: el registro deja cookie de sesión: se limpia para probar el login.
		await check('login por UI entra y el feed saluda', async () => {
			await page.context().clearCookies();
			const respuestaLogin = page.waitForResponse(
				(r) => r.url() === API + '/login' && r.request().method() === 'POST',
				{ timeout: TIMEOUT }
			);
			await ir(page, '/login');
			await rellenar(page.getByLabel('Usuario o email'), username);
			await rellenar(page.locator('form input[type="password"]'), password);
			await page.locator('form').getByRole('button', { name: 'Ingresar' }).click();
			const res = await respuestaLogin;
			if (res.status() < 200 || res.status() >= 300)
				throw new Error(`POST /login devolvió ${res.status()}`);
			const cuerpo = (await res.json()) as { username?: string };
			if (cuerpo.username !== username) throw new Error('POST /login no devolvió el usuario');
			await page.waitForURL('**/feed', { timeout: TIMEOUT });
			// Ojo: el toast de bienvenida dice lo mismo que el header:
			// se toma la primera coincidencia para no ambiguar.
			await page.getByText(`Hola, ${username}`).first().waitFor({ timeout: TIMEOUT });
		});

		// (d3) Publicar por UI: el feed abre "Nueva posta" en
		// categoría Propuesta (plantilla sin requeridos) y el título queda visible.
		// Ojo: la sesión va en cookie HttpOnly: se navega por el link Feed
		// (SPA, sin recarga) para no depender de la rehidratación.
		await check('publicar por UI muestra la posta en el feed', async () => {
			const respuestaCrear = page.waitForResponse(
				(r) => r.url() === API + '/postas' && r.request().method() === 'POST',
				{ timeout: TIMEOUT }
			);
			await page.getByRole('link', { name: 'Feed' }).click();
			await page.waitForURL('**/feed', { timeout: TIMEOUT });
			await page.getByRole('heading', { name: 'Feed' }).waitFor({ timeout: TIMEOUT });
			// El botón Publicar abre el modal por estado Svelte: si el click
			// cayó pre-hidratación se reintenta hasta ver el modal.
			let modalVisto = false;
			for (let intento = 0; intento < 4 && !modalVisto; intento++) {
				await page.getByRole('button', { name: 'Publicar' }).first().click();
				try {
					await page.getByText('Nueva posta').first().waitFor({ timeout: 5000 });
					modalVisto = true;
				} catch {
					await page.waitForFunction(() => document.querySelector('[role="dialog"]') !== null, undefined, { timeout: 2_000 }).catch(() => undefined);
				}
			}
			if (!modalVisto) throw new Error('el modal de publicar no abrió');
			const dialogo = page.getByRole('dialog');
			// PROP-10: sin select de categoría (propiedades con default 'aviso').
			await rellenar(dialogo.getByLabel('Título'), titulo);
			await rellenar(dialogo.getByLabel(/Cuerpo/), 'Publicada por el smoke e2e.');
			await dialogo.getByRole('button', { name: 'Publicar' }).click();
			const res = await respuestaCrear;
			if (res.status() !== 201) throw new Error(`POST /postas devolvió ${res.status()}`);
			const creada = (await res.json()) as { id?: string };
			if (!creada.id) throw new Error('POST /postas no devolvió id');
			postaId = creada.id;
			await page.getByText(titulo).first().waitFor({ timeout: TIMEOUT });
			// Limpieza inmediata con la sesión vigente (fetch del navegador
			// lleva la cookie; evita re-entrar por API tras el logout).
			const borrada = await page.evaluate(
				async ({ api, id }: { api: string; id: string }) => {
					const r = await fetch(`${api}/postas/${id}`, { method: 'DELETE', credentials: 'include' });
					return r.status;
				},
				{ api: API, id: postaId }
			);
			console.log(`  limpieza — DELETE /postas/${postaId}: ${borrada}`);
			if (borrada !== 204 && borrada !== 200) throw new Error(`DELETE devolvió ${borrada}`);
			postaId = '';
		});

		// (d4) Logout por UI en el feed: menú de cuenta → Cerrar sesión, vuelve a mostrar Entrar.
		await check('logout por UI vuelve a Entrar', async () => {
			await page.getByRole('button', { name: 'Menú de cuenta' }).click();
			await page.getByRole('button', { name: 'Cerrar sesión' }).click();
			await page.getByRole('link', { name: 'Ingresar' }).waitFor({ timeout: TIMEOUT });
		});
	} finally {
		// El user demo queda; sin endpoint de borrado de users se purga
		// por SQL en CI si hace falta. La posta se borró en (d3) con la
		// sesión vigente; si quedó (postaId no vacío), se informa.
		if (postaId) console.error(`  AVISO — limpieza pendiente: /postas/${postaId} no se borró`);
		await browser.close();
	}
	if (fallas > 0) {
		console.error(`[e2e:smoke] ${fallas} falla(s)`);
		process.exit(1);
	}
	console.log('[e2e:smoke] verde');
}

await main();
