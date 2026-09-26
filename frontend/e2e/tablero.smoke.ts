// TYPE: Functional
// ROLE: Smoke E2E mínimo: landing + tablero contra API real
// RESPONSIBILITY: Verificar punta a punta que / y /tablero cargan y el tablero pide GET /postas
// MAIN OPERATION: main(): abre Chromium, corre 3 aserciones y sale distinto de cero si alguna falla
// Uso: BASE_URL=http://127.0.0.1:1420 API_URL=http://127.0.0.1:8080 bun run e2e:smoke
// (los servidores los levanta quien lo invoca, igual que el job `e2e` de CI).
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
	} finally {
		await browser.close();
	}
	if (fallas > 0) {
		console.error(`[e2e:smoke] ${fallas} falla(s)`);
		process.exit(1);
	}
	console.log('[e2e:smoke] verde');
}

await main();
