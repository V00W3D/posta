// Script de verificación del render de /carpeta (no es test de vitest).
// Uso: bun scripts/verificar-carpeta.ts  (con `bun run preview` en :1420)
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:1420/carpeta';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores: string[] = [];
page.on('pageerror', (e) => errores.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

await page.pdf({ path: '/tmp/carpeta.pdf', format: 'A4', printBackground: true });
await page.screenshot({ path: '/tmp/carpeta-portada.png' });
await page.evaluate(() => document.querySelector('#anexos')?.scrollIntoView());
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/carpeta-anexos.png' });

console.log(JSON.stringify({ errores, url: page.url() }));
await browser.close();
