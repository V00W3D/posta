// TYPE: Functional
// ROLE: Spec e2e del Shell (DIS-06, CAs 01/02/03/04/05/07).
// RESPONSIBILITY: Probar navegación, menú de cuenta, buscador, layout y header.
// MAIN OPERATION: Ninguna (spec): seis grupos — destinos, publicar, menú, búsqueda, geometría y capturas.

import { expect, test, type Page } from '@playwright/test';
import { openAt } from './helpers.ts';

/**
 * Registra un usuario completo por API (rutas reales, sin inventar nada).
 * Hace falta porque el seed del setup global manda /register sin
 * first_name/last_names (obligatorios) y el usuario e2e_vecino nunca se crea.
 */
const registrar = async (page: Page, username: string): Promise<void> => {
	const api = process.env['E2E_API_URL'] ?? 'http://127.0.0.1:18081';
	// Por fetch en la página (no page.request): el guarda de origen exige
	// Origin del frontend y el contexto API de Playwright no lo manda (403).
	await page.evaluate(
		async ({ api, username }: { api: string; username: string }) => {
			const r = await fetch(`${api}/register`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					username,
					email: `${username}@posta.local`,
					password: 'E2e1234!',
					first_name: 'E2e',
					last_names: ['Vecino'],
					acepta_terminos: true,
					mayor_13: true
				})
			}).catch(() => undefined);
			if (!r) return 'fetch falló';
			return `${r.status} ${(await r.text()).slice(0, 300)}`;
		},
		{ api, username }
	);
};

/**
 * Entra por la UI con un usuario recién registrado. No usa signInAs porque el
 * PasswordField duplica el nombre accesible (label + mostrar/ocultar) y el
 * helper falla por strict mode; acá se apunta a los inputs por nombre.
 */
const entrarComo = async (page: Page, username: string): Promise<void> => {
	await openAt(page, DESKTOP, '/login');
	await registrar(page, username);
	await page.locator('input[name="username"]').fill(username);
	await page.locator('input[name="password"]').fill('E2e1234!');
	await page.getByRole('button', { name: /ingresar|entrar|iniciar/i }).click();
	await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
};

const DESKTOP = { name: 'desktop-xl', width: 1920, height: 1080 };
const LAPTOP = { name: 'laptop', width: 1024, height: 768 };

/** Nombres de destinos de la barra lateral (nav "Principal" de escritorio). */
const sidebarDe = (page: Parameters<typeof openAt>[0]) =>
	page.getByRole('navigation', { name: 'Principal' });

test.describe('shell CA-01: destinos por rol', () => {
	/** Visitante ve Feed (+Ingresar) y no ve destinos de usuario. */
	test('visitante ve Feed, sin Guardados/Mensajes/Perfil/Admin', async ({ page }) => {
		await openAt(page, DESKTOP, '/feed');
		const nav = sidebarDe(page);
		await expect(nav.getByRole('link', { name: 'Feed' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Guardados' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'Mensajes' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'Perfil' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Ingresar' })).toBeVisible();
	});

	/** Usuario ve Feed/Guardados/Mensajes/Perfil y no ve Admin. */
	test('usuario ve sus cuatro destinos, sin Admin', async ({ page }) => {
		await entrarComo(page, 'e2e_usr1');
		await openAt(page, DESKTOP, '/feed');
		const nav = sidebarDe(page);
		for (const dest of ['Feed', 'Guardados', 'Mensajes', 'Perfil']) {
			await expect(nav.getByRole('link', { name: dest })).toBeVisible();
		}
		await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
	});

	/** Admin además ve Admin. */
	test('admin además ve Admin', async ({ page }) => {
		await openAt(page, DESKTOP, '/login');
		await page.locator('input[name="username"]').fill('e2e_admin');
		await page.locator('input[name="password"]').fill('E2e1234!');
		await page.getByRole('button', { name: /ingresar|entrar|iniciar/i }).click();
		await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
		await openAt(page, DESKTOP, '/feed');
		await expect(sidebarDe(page).getByRole('link', { name: 'Admin' })).toBeVisible();
	});
});

test.describe('shell CA-02: sin sesión no hay Publicar', () => {
	/** Sin sesión el Publicar del header no existe; sí Ingresar y Crear cuenta. */
	test('visitante no ve Publicar en el header; ve Ingresar y Crear cuenta', async ({ page }) => {
		await openAt(page, DESKTOP, '/feed');
		const header = page.locator('header').first();
		await expect(header.getByRole('button', { name: /publicar/i })).toHaveCount(0);
		await expect(header.getByRole('link', { name: 'Ingresar' })).toBeVisible();
		await expect(header.getByRole('link', { name: 'Crear cuenta' })).toBeVisible();
	});
	// Nota: el círculo Publicar de la barra inferior móvil sí se muestra sin
	// sesión (anatomía BC lo lista incondicional), pero ?publicar=1 solo abre
	// el formulario con sesión (feed/+page.svelte:198); no es hallazgo.
});

test.describe('shell CA-03: menú de cuenta', () => {
	/** Esc cierra el menú y el foco vuelve al avatar. */
	test('Esc cierra y devuelve el foco al avatar', async ({ page }) => {
		await entrarComo(page, 'e2e_usr2');
		await openAt(page, DESKTOP, '/feed');
		await page.getByRole('button', { name: 'Menú de cuenta' }).click();
		await expect(page.getByRole('navigation', { name: 'Cuenta' })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('navigation', { name: 'Cuenta' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Menú de cuenta' })).toBeFocused();
	});

	/** Clic afuera cierra el menú. */
	test('clic afuera cierra el menú', async ({ page }) => {
		await entrarComo(page, 'e2e_usr3');
		await openAt(page, DESKTOP, '/feed');
		await page.getByRole('button', { name: 'Menú de cuenta' }).click();
		await expect(page.getByRole('navigation', { name: 'Cuenta' })).toBeVisible();
		await page.mouse.click(960, 540);
		await expect(page.getByRole('navigation', { name: 'Cuenta' })).toHaveCount(0);
	});
});

test.describe('shell CA-04: buscador global', () => {
	/** En /feed escribir actualiza ?q= con replaceState, sin recargar. */
	test('en /feed escribir actualiza ?q= sin recargar', async ({ page }) => {
		await entrarComo(page, 'e2e_usr1');
		await openAt(page, DESKTOP, '/feed');
		await page.evaluate(() => {
			(window as unknown as { __marca: number }).__marca = 7;
		});
		await page.getByPlaceholder(/buscá postas/i).first().fill('bici');
		// El debounce es setTimeout: el reloj falso del openAt lo congela.
		await page.clock.runFor(1000);
		await expect.poll(async () => new URL(page.url()).searchParams.get('q'), { timeout: 10_000 }).toBe('bici');
		// replaceState no recarga: la marca en window sobrevive.
		expect(await page.evaluate(() => (window as unknown as { __marca: number }).__marca)).toBe(7);
	});

	/** Fuera del feed, Enter navega a /feed con la query escrita. */
	test('fuera del feed Enter navega a /feed?q=', async ({ page }) => {
		await entrarComo(page, 'e2e_usr1');
		await openAt(page, DESKTOP, '/cuenta');
		const campo = page.getByPlaceholder(/buscá postas/i).first();
		await campo.fill('peluqueria');
		await campo.press('Enter');
		await page.waitForURL((url) => url.pathname === '/feed', { timeout: 15_000 });
	});

	test('hallazgo: /feed conserva ?q= al llegar desde el buscador', async ({ page }) => {
		await entrarComo(page, 'e2e_usr1');
		await openAt(page, DESKTOP, '/cuenta');
		const campo = page.getByPlaceholder(/buscá postas/i).first();
		await campo.fill('peluqueria');
		await campo.press('Enter');
		await expect
			.poll(() => new URL(page.url()).searchParams.get('q'), { timeout: 15_000 })
			.toBe('peluqueria');
	});
});

test.describe('shell CA-05: geometría a 1920x1080', () => {
	test('header simétrico y sidebar en x=0', async ({ page }) => {
		await openAt(page, DESKTOP, '/feed');
		const sidebar = sidebarDe(page);
		const cajaBarra = await sidebar.boundingBox();
		expect(cajaBarra, 'sidebar sin caja').not.toBeNull();
		if (!cajaBarra) return;
		expect(cajaBarra.x, 'la sidebar no empieza en x=0').toBe(0);
		// Simetría perfecta del header: padding izquierdo == derecho (16/16).
		const fila = page.locator('header > div').first();
		const cajaFila = await fila.boundingBox();
		expect(cajaFila, 'header sin caja').not.toBeNull();
		if (!cajaFila) return;
		const logo = page.getByRole('link', { name: 'Posta, inicio' });
		const cajaLogo = await logo.boundingBox();
		expect(cajaLogo, 'logo sin caja').not.toBeNull();
		if (!cajaLogo) return;
		expect(Math.round(cajaLogo.x), 'logo alineado al padding del header').toBe(16);
		// Buscador centrado al viewport (centro exacto ±2px).
		const campo = page.getByRole('searchbox').first();
		const cajaCampo = await campo.boundingBox();
		expect(cajaCampo, 'buscador sin caja').not.toBeNull();
		if (!cajaCampo) return;
		const centroCampo = cajaCampo.x + cajaCampo.width / 2;
		expect(Math.abs(centroCampo - 960), `buscador en ${centroCampo}`).toBeLessThanOrEqual(2);
	});
});

test.describe('shell CA-07: capturas del header', () => {
	for (const viewport of [
		{ name: 'w1440', width: 1440, height: 900 },
		LAPTOP,
		{ name: 'mobile', width: 390, height: 844 }
	]) {
		/** Captura del header a cada ancho; >1% de píxeles distintos rompe. */
		test(`header a ${viewport.width}px`, async ({ page }) => {
			await openAt(page, viewport, '/feed');
			await expect(page.locator('header').first()).toHaveScreenshot(
				`header-${viewport.width}.png`,
				{ maxDiffPixelRatio: 0.01 }
			);
		});
	}
});
