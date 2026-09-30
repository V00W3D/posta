// Capturas UI-20: abre cada ventana de /_diseno y la fotografía.
// Uso: bun scripts/capturas-ui20.ts (con `bun run dev` corriendo en 1420).
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:1420/_diseno';
const SALIDA = '/tmp/opencode/ui20';

const casos: Array<{ boton: string; archivo: string }> = [
	{ boton: 'Confirmar destructiva', archivo: 'ui20-confirmar.png' },
	{ boton: 'Baja con BAJA', archivo: 'ui20-baja.png' },
	{ boton: 'Compartir', archivo: 'ui20-compartir.png' },
	{ boton: 'Bloquear', archivo: 'ui20-bloquear.png' }
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(BASE, { waitUntil: 'networkidle' });
for (const c of casos) {
	await page.getByRole('button', { name: c.boton, exact: true }).click();
	await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${SALIDA}-${c.archivo}` });
	await page.keyboard.press('Escape');
	await page.waitForSelector('[role="dialog"]', { state: 'detached', timeout: 5000 }).catch(() => {});
}
await browser.close();
console.log('listo');
