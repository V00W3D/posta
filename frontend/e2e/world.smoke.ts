// TYPE: Functional
// ROLE: Smoke E2E: landing + world/feed + sesión (registro, login, publicar, logout) contra API real
// RESPONSIBILITY: Verificar punta a punta que / , /world y /feed cargan y que un vecino nuevo se registra, entra, publica y sale por UI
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
	// Tras el login el world/feed pueden seguir pidiendo (ciudad, feed):
	// se intenta quietud y se sigue igual; `rellenar` verifica hidratación.
	try {
		await page.waitForLoadState('networkidle', { timeout: 15_000 });
	} catch {
		await page.waitForTimeout(2000);
	}
}

async function rellenar(campo: Locator, valor: string): Promise<void> {
	for (let intento = 0; intento < 3; intento++) {
		await campo.fill(valor);
		await campo.page().waitForTimeout(500);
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

		// (a) La landing carga y muestra el hero.
		await check('landing / muestra el hero', async () => {
			await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.locator('#hero').waitFor({ timeout: TIMEOUT });
			const texto = (await page.locator('#hero').textContent()) ?? '';
			if (!texto.includes('Tu terreno propio en una ciudad compartida'))
				throw new Error(`hero inesperado: ${JSON.stringify(texto)}`);
		});

		// (b) El world carga la ciudad (solo lectura pública).
		await check('world /world muestra la ciudad', async () => {
			await page.goto(BASE + '/world', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.getByRole('heading', { name: 'World' }).waitFor({ timeout: TIMEOUT });
			await page.getByText('Tocá un terreno').waitFor({ timeout: TIMEOUT });
		});

		// (c) El feed carga y la API real responde el feed (entra al navegador).
		await check('feed /feed carga y la API responde el feed', async () => {
			const respuestaApi = page.waitForResponse(
				(r) => r.url().includes('/postas') && r.request().method() === 'GET',
				{ timeout: TIMEOUT }
			);
			await page.goto(BASE + '/feed', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.getByRole('heading', { name: 'Feed' }).waitFor({ timeout: TIMEOUT });
			await page.getByText('Lo último del barrio').waitFor({ timeout: TIMEOUT });
			const res = await respuestaApi;
			if (res.status() !== 200) throw new Error(`feed devolvió ${res.status()}`);
		});

		// (legacy) /tablero redirige al world.
		await check('/tablero legacy redirige a /world', async () => {
			await page.goto(BASE + '/tablero', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.waitForURL('**/world', { timeout: TIMEOUT });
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
			await page.getByRole('button', { name: 'Crear cuenta' }).click();
			await page.getByRole('status').getByText('¡Cuenta creada!').waitFor({ timeout: TIMEOUT });
		});

		// (d2) Login por UI: /login entra y vuelve al world con saludo propio.
		await check('login por UI entra y el world saluda', async () => {
			const respuestaLogin = page.waitForResponse(
				(r) => r.url() === API + '/login' && r.request().method() === 'POST',
				{ timeout: TIMEOUT }
			);
			await ir(page, '/login');
			await rellenar(page.getByLabel('Usuario o email'), username);
			await rellenar(page.locator('form input[type="password"]'), password);
			await page.locator('form').getByRole('button', { name: 'Entrar' }).click();
			const res = await respuestaLogin;
			if (res.status() < 200 || res.status() >= 300)
				throw new Error(`POST /login devolvió ${res.status()}`);
			const cuerpo = (await res.json()) as { token?: string };
			if (!cuerpo.token) throw new Error('POST /login no devolvió token');
			await page.waitForURL('**/world', { timeout: TIMEOUT });
			// Ojo: el toast de bienvenida dice lo mismo que el header:
			// se acota al banner para no ambiguar.
			await page.getByRole('banner').getByText(`Hola, ${username}`).waitFor({ timeout: TIMEOUT });
		});

		// (d3) Publicar por UI: el feed abre "Nueva posta en tu terreno" en
		// categoría Propuesta (plantilla sin requeridos) y el título queda visible.
		// Ojo: la sesión vive solo en memoria: se navega por el link Feed
		// (SPA, sin recarga) porque un goto pierde el access y el refresh
		// tras recarga hoy responde 403 (ver PENDIENTE).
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
					await page.getByText('Nueva posta en tu terreno').waitFor({ timeout: 5000 });
					modalVisto = true;
				} catch {
					await page.waitForTimeout(2000);
				}
			}
			if (!modalVisto) throw new Error('el modal de publicar no abrió');
			const dialogo = page.getByRole('dialog');
			await dialogo.getByLabel('Categoría').selectOption('propuesta');
			await rellenar(dialogo.getByLabel('Título'), titulo);
			await rellenar(dialogo.getByLabel(/Cuerpo/), 'Publicada por el smoke e2e.');
			await dialogo.getByRole('button', { name: 'Publicar' }).click();
			const res = await respuestaCrear;
			if (res.status() !== 201) throw new Error(`POST /postas devolvió ${res.status()}`);
			const creada = (await res.json()) as { id?: string };
			if (!creada.id) throw new Error('POST /postas no devolvió id');
			postaId = creada.id;
			await page.getByText(titulo).first().waitFor({ timeout: TIMEOUT });
		});

		// (d4) Logout por UI en el feed: vuelve a mostrar Entrar.
		await check('logout por UI vuelve a Entrar', async () => {
			await page.getByRole('button', { name: 'Salir' }).click();
			await page.getByRole('link', { name: 'Entrar' }).waitFor({ timeout: TIMEOUT });
		});
	} finally {
		// Limpieza: se borra la posta creada vía API (el token de la UI
		// quedó revocado por el logout: se pide uno fresco por API).
		// El user demo queda; sin endpoint de borrado de users se purga
		// por SQL en CI si hace falta.
		if (postaId) {
			try {
				const login = await fetch(`${API}/login`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ identity: username, password })
				});
				if (!login.ok) throw new Error(`POST /login devolvió ${login.status}`);
				const sesion = (await login.json()) as { token?: string };
				if (!sesion.token) throw new Error('POST /login no devolvió token');
				const res = await fetch(`${API}/postas/${postaId}`, {
					method: 'DELETE',
					headers: { Authorization: `Bearer ${sesion.token}` }
				});
				console.log(`  limpieza — DELETE /postas/${postaId}: ${res.status}`);
				if (res.status !== 204) throw new Error(`DELETE devolvió ${res.status}`);
			} catch (e) {
				fallas += 1;
				console.error(`  FALLO — limpieza: no se pudo borrar la posta: ${String(e)}`);
			}
		}
		await browser.close();
	}
	if (fallas > 0) {
		console.error(`[e2e:smoke] ${fallas} falla(s)`);
		process.exit(1);
	}
	console.log('[e2e:smoke] verde');
}

await main();
