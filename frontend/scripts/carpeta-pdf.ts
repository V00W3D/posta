// Genera PDF determinista de /carpeta como entregable principal.
// Uso: bun run carpeta:pdf  (hace build + preview + espera bandera + pdf)
// Salida: frontend/static/carpeta-tfi-posta.pdf + build/carpeta-tfi-posta.pdf
import { chromium } from 'playwright-core';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 1427;
const BASE = `http://localhost:${PORT}/carpeta`;
const OUT_STATIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'static', 'carpeta-tfi-posta.pdf');

async function esperarServidor(url: string, ms: number): Promise<void> {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		try { const r = await fetch(url); if (r.ok) return; } catch { /* reintentar */ }
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Servidor no levantó en ${ms}ms: ${url}`);
}

async function main(): Promise<void> {
	console.log('[carpeta:pdf] build...');
	const build = Bun.spawn(['bun', 'run', 'build'], { cwd: join(dirname(fileURLToPath(import.meta.url)), '..'), stdout: 'inherit', stderr: 'inherit' });
	await build.exited;
	if (build.exitCode !== 0) throw new Error(`build falló con ${build.exitCode}`);
	console.log('[carpeta:pdf] preview en', PORT);
	let preview: ChildProcess | null = null;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: join(dirname(fileURLToPath(import.meta.url)), '..'), stdio: ['ignore', 'pipe', 'pipe'] });
		preview.stdout?.on('data', (d) => process.stdout.write(`[preview] ${d}`));
		preview.stderr?.on('data', (d) => process.stderr.write(`[preview-err] ${d}`));
		await esperarServidor(BASE, 15000);
		console.log('[carpeta:pdf] abriendo /carpeta');
		const browser = await chromium.launch();
		const page = await browser.newPage();
		const errores: string[] = [];
		page.on('pageerror', (e) => errores.push(String(e.message ?? e)));
		page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
		await page.goto(BASE, { waitUntil: 'networkidle' });
		// Esperar bandera data-carpeta-lista=true (no timeout fijo)
		console.log('[carpeta:pdf] esperando paginación (data-carpeta-lista=true)...');
		await page.waitForFunction(() => document.body.dataset.carpetaLista === 'true', { timeout: 30000 });
		if (errores.length) console.warn('[carpeta:pdf] errores en página:', errores);
		mkdirSync(dirname(OUT_STATIC), { recursive: true });
		console.log('[carpeta:pdf] generando PDF', OUT_STATIC);
		await page.pdf({ path: OUT_STATIC, format: 'A4', preferCSSPageSize: true, printBackground: true });
		await browser.close();
		// Copiar también a build/ para que el preview estático lo sirva
		const outBuild = join(dirname(fileURLToPath(import.meta.url)), '..', 'build', 'carpeta-tfi-posta.pdf');
		try { mkdirSync(dirname(outBuild), { recursive: true }); await Bun.write(outBuild, await Bun.file(OUT_STATIC).arrayBuffer()); } catch { /* build puede no existir */ }
		const stat = await Bun.file(OUT_STATIC).arrayBuffer();
		console.log(`[carpeta:pdf] listo: ${OUT_STATIC} (${(stat.byteLength / 1024).toFixed(1)} KB)`);
	} finally {
		if (preview) { preview.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 400)); preview.kill('SIGKILL'); }
	}
}

main().catch((e) => { console.error('[carpeta:pdf] ERROR', e); process.exit(1); });
