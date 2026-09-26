// TYPE: Functional
// ROLE: Smoke E2E: landing + tablero + sesión (registro, login, publicar, logout) contra API real
// RESPONSIBILITY: Verificar punta a punta que / y /tablero cargan y que un vecino nuevo se registra, entra, publica y sale por UI
// MAIN OPERATION: main(): abre Chromium, corre 6 aserciones y sale distinto de cero si alguna falla
// Uso: BASE_URL=http://127.0.0.1:1420 API_URL=http://127.0.0.1:8080 bun run e2e:smoke
// (los servidores los levanta quien lo invoca, igual que el job `e2e` de CI).
// Limpieza: la posta creada se borra vía DELETE /postas/{id}; el user demo
// (e2e_<timestamp>) no tiene endpoint de borrado y se purga por SQL en CI si hace falta.
import { chromium } from 'playwright-core';

const BASE = process.env['BASE_URL'] ?? 'http://127.0.0.1:1420';
const API = process.env['API_URL'] ?? 'http://127.0.0.1:8080';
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
	let tokenSesion = '';
	let postaId = '';
	try {
		const page = await browser.newPage();

		// (a) La landing carga y muestra el hero.
		await check('landing / muestra el hero', async () => {
			await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.locator('#hero').waitFor({ timeout: TIMEOUT });
			const texto = (await page.locator('#hero').textContent()) ?? '';
			if (!texto.includes('cartelera hiperlocal'))
				throw new Error(`hero inesperado: ${JSON.stringify(texto)}`);
		});

		// (b+c) El tablero carga el paño y la API real responde GET /postas
		// (la respuesta entra al navegador: el backend manda
		// `Access-Control-Allow-Credentials` y el frente usa credentials).
		await check('tablero /tablero carga y la API responde GET /postas', async () => {
			const respuestaApi = page.waitForResponse(
				(r) => r.url().startsWith(API + '/postas') && r.request().method() === 'GET',
				{ timeout: TIMEOUT }
			);
			await page.goto(BASE + '/tablero', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			// Paño: marca del header + acceso a entrar (estables, visibles sin sesión).
			await page.getByRole('link', { name: 'Posta' }).waitFor({ timeout: TIMEOUT });
			await page.getByRole('button', { name: 'Entrar' }).waitFor({ timeout: TIMEOUT });
			const res = await respuestaApi;
			if (res.status() !== 200) throw new Error(`GET /postas devolvió ${res.status()}`);
		});

		// Salud de la API real.
		await check('API GET / responde 200', async () => {
			const res = await page.request.get(API + '/');
			if (res.status() !== 200) throw new Error(`GET / devolvió ${res.status()}`);
		});

		// (d1) Registro por UI: /register crea la cuenta y muestra éxito propio.
		await check('register por UI crea la cuenta', async () => {
			await page.goto(BASE + '/register', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.getByLabel('Usuario').fill(username);
			await page.getByLabel('Email').fill(email);
			// Ojo: `getByLabel('Contraseña')` también matchea el botón
			// "Mostrar contraseña" del PasswordField: se usa el input por tipo.
			await page.locator('form input[type="password"]').first().fill(password);
			await page.getByLabel('Repetí la contraseña').fill(password);
			// Ojo: el asterisco de requerido integra el nombre accesible
			// ("Nombre *") y "nombres" es subcadena de "Segundos nombres":
			// se ancla al inicio para no ambiguar.
			await page.getByLabel(/^Nombre/).fill('E2e');
			await page.getByLabel(/^Apellidos/).fill('Tester');
			await page.getByRole('button', { name: 'Crear cuenta' }).click();
			await page.getByRole('status').getByText('¡Cuenta creada!').waitFor({ timeout: TIMEOUT });
		});

		// (d2) Login por UI: /login entra y el tablero muestra Publicar/Salir.
		// Se captura el token del POST /login para la limpieza por API.
		await check('login por UI entra y el tablero muestra sesión', async () => {
			const respuestaLogin = page.waitForResponse(
				(r) => r.url() === API + '/login' && r.request().method() === 'POST',
				{ timeout: TIMEOUT }
			);
			await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
			await page.getByLabel('Usuario o email').fill(username);
			await page.locator('form input[type="password"]').fill(password);
			await page.locator('form').getByRole('button', { name: 'Entrar' }).click();
			const res = await respuestaLogin;
			if (res.status() < 200 || res.status() >= 300)
				throw new Error(`POST /login devolvió ${res.status()}`);
			const cuerpo = (await res.json()) as { token?: string };
			if (!cuerpo.token) throw new Error('POST /login no devolvió token');
			tokenSesion = cuerpo.token;
			await page.getByRole('button', { name: 'Publicar' }).first().waitFor({ timeout: TIMEOUT });
			await page.getByRole('button', { name: 'Cerrar sesión' }).waitFor({ timeout: TIMEOUT });
		});

		// (d3) Publicar por UI: modal Nueva posta en categoría Propuesta
		// (plantilla sin requeridos) y el título queda visible en el tablero.
		await check('publicar por UI muestra la posta en el tablero', async () => {
			const respuestaCrear = page.waitForResponse(
				(r) => r.url() === API + '/postas' && r.request().method() === 'POST',
				{ timeout: TIMEOUT }
			);
			await page.getByRole('button', { name: 'Publicar' }).first().click();
			await page.getByText('Nueva posta').waitFor({ timeout: TIMEOUT });
			// El tablero también tiene "Filtrar por categoría": se acota al diálogo.
			const dialogo = page.getByRole('dialog');
			await dialogo.getByLabel('Categoría').selectOption('propuesta');
			await dialogo.getByLabel('Título').fill(titulo);
			await dialogo.getByLabel(/Cuerpo/).fill('Publicada por el smoke e2e.');
			await dialogo.getByRole('button', { name: 'Publicar' }).click();
			const res = await respuestaCrear;
			if (res.status() !== 201) throw new Error(`POST /postas devolvió ${res.status()}`);
			const creada = (await res.json()) as { id?: string };
			if (!creada.id) throw new Error('POST /postas no devolvió id');
			postaId = creada.id;
			await page.getByText(titulo).first().waitFor({ timeout: TIMEOUT });
		});

		// (d4) Logout por UI: vuelve a mostrar Entrar.
		await check('logout por UI vuelve a Entrar', async () => {
			await page.getByRole('button', { name: 'Cerrar sesión' }).click();
			await page.getByRole('button', { name: 'Entrar' }).waitFor({ timeout: TIMEOUT });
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
