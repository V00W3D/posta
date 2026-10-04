// TYPE: Functional
// ROLE: Ayudas compartidas de la suite e2e (navegación determinista y aserciones de layout).
// RESPONSIBILITY: Abrir rutas con reloj fijo y verificar scroll, viewport y solapes.
// MAIN OPERATION: openAt(): navega a una ruta con viewport, reloj y red controlados.

import { expect, type Locator, type Page } from '@playwright/test';
import type { Viewport } from './viewports.ts';

/** Instante fijo para el reloj de las pruebas (mediodía UTC, sin horario de verano). */
export const FIXED_TIME = '2026-03-15T12:00:00.000Z';

/** Base del frontend bajo prueba (la levanta el setup global). */
export const baseUrl = (): string => process.env['E2E_BASE_URL'] ?? 'http://127.0.0.1:11420';

/**
 * Abre una ruta con el viewport dado en condiciones deterministas: reloj fijo,
 * movimiento reducido, sin red externa y con las fuentes listas antes de medir.
 */
export const openAt = async (page: Page, viewport: Viewport, path: string): Promise<void> => {
	await page.setViewportSize({ width: viewport.width, height: viewport.height });
	await page.clock.install({ time: new Date(FIXED_TIME) });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	// Sin red externa: todo lo que no sea loopback se aborta.
	await page.route(/^(https?:)?\/\/(?!127\.0\.0\.1|localhost).*/, async (route) => {
		await route.abort();
	});
	await page.goto(baseUrl() + path, { waitUntil: 'domcontentloaded' });
	try {
		await page.waitForLoadState('networkidle', { timeout: 15_000 });
	} catch {
		// El feed sigue encuestando (ciudad, notificaciones): se sigue igual.
	}
	// Propósito: medir con la tipografía final. Decisión: esperar a fonts.ready.
	// Falla si las fuentes no cargan (muestra fallback). Efecto: medidas estables.
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
};

/**
 * Falla si la página tiene scroll horizontal (ancho de scroll mayor al viewport).
 */
export const expectNoHorizontalScroll = async (page: Page): Promise<void> => {
	const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	expect(overflow, `scroll horizontal de ${overflow}px`).toBeLessThanOrEqual(0);
};

/**
 * Falla si el elemento queda fuera del viewport visible.
 */
export const expectInViewport = async (locator: Locator): Promise<void> => {
	await expect(locator, 'elemento fuera del viewport').toBeInViewport();
};

/**
 * Falla si las cajas de dos elementos se solapan (intersección con área > 0).
 */
export const expectNoOverlap = async (a: Locator, b: Locator): Promise<void> => {
	const boxA = await a.boundingBox();
	const boxB = await b.boundingBox();
	expect(boxA, 'sin caja visible en A').not.toBeNull();
	expect(boxB, 'sin caja visible en B').not.toBeNull();
	if (!boxA || !boxB) return;
	const overlapX = Math.min(boxA.x + boxA.width, boxB.x + boxB.width) - Math.max(boxA.x, boxB.x);
	const overlapY = Math.min(boxA.y + boxA.height, boxB.y + boxB.height) - Math.max(boxA.y, boxB.y);
	const overlap = overlapX > 0 && overlapY > 0;
	expect(overlap, `solape de ${Math.max(0, overlapX)}x${Math.max(0, overlapY)}px`).toBe(false);
};

/**
 * Entra como un usuario existente (email + contraseña) desde /login.
 * Requiere que el setup haya sembrado el usuario.
 */
export const signInAs = async (page: Page, email: string, password: string): Promise<void> => {
	await page.goto(baseUrl() + '/login', { waitUntil: 'domcontentloaded' });
	await page.getByLabel(/correo|email/i).fill(email);
	await page.getByLabel('Contraseña', { exact: true }).fill(password);
	await page.getByRole('button', { name: /ingresar|entrar|iniciar/i }).click();
	await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
};
