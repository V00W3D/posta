// Genera PDF determinista de /carpeta/fuente como entregable principal.
// Uso: bun run carpeta:pdf  (hace build + preview + espera bandera + pdf)
// Salida: frontend/static/carpeta-tfi-posta.pdf + build/carpeta-tfi-posta.pdf
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const PORT = 1427;
const BASE = `http://localhost:${PORT}/carpeta/fuente`;
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_STATIC = join(DIR, 'static', 'carpeta-tfi-posta.pdf');

const esperarServidor = async (url: string, ms: number): Promise<void> => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		try {
			const r = await fetch(url);
			if (r.ok) return;
		} catch {
			/* reintentar */
		}
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Servidor no levantó en ${ms}ms: ${url}`);
};

const main = async (): Promise<void> => {
	console.log('[carpeta:pdf] build...');
	const build = Bun.spawn(['bun', 'run', 'build'], { cwd: DIR, stdout: 'inherit', stderr: 'inherit' });
	await build.exited;
	if (build.exitCode !== 0) throw new Error(`build falló con ${build.exitCode}`);
	console.log('[carpeta:pdf] preview en', PORT);
	let preview: ChildProcess | null = null;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
			cwd: DIR,
			stdio: ['ignore', 'pipe', 'pipe']
		});
		await esperarServidor(BASE, 20000);
		await conPagina(9345, async ({ send, expr }) => {
			await send('Page.navigate', { url: BASE });
			for (let i = 0; i < 15; i++) {
				await Bun.sleep(2000);
				if ((await expr(`document.body.dataset.carpetaLista === 'true'`)) === true) break;
				if (i === 14) throw new Error('bandera data-carpeta-lista no apareció en 30s');
			}
			const hojas = await expr(`document.querySelectorAll('.pagedjs_page').length`);
			console.log('[carpeta:pdf] hojas en pantalla:', hojas);
			const pdf = await send('Page.printToPDF', {
				preferCSSPageSize: true,
				printBackground: true
			});
			mkdirSync(dirname(OUT_STATIC), { recursive: true });
			await Bun.write(OUT_STATIC, Buffer.from(pdf.data, 'base64'));
			const outBuild = join(DIR, 'build', 'carpeta-tfi-posta.pdf');
			try {
				mkdirSync(dirname(outBuild), { recursive: true });
				await Bun.write(outBuild, await Bun.file(OUT_STATIC).arrayBuffer());
			} catch {
				/* build puede no existir */
			}
			const bytes = (await Bun.file(OUT_STATIC).arrayBuffer()).byteLength;
			console.log(`[carpeta:pdf] listo: ${OUT_STATIC} (${(bytes / 1024).toFixed(1)} KB)`);
		});
	} finally {
		if (preview) {
			preview.kill('SIGTERM');
			await new Promise((r) => setTimeout(r, 400));
			preview.kill('SIGKILL');
		}
	}
};

main().catch((e) => {
	console.error('[carpeta:pdf] ERROR', e);
	process.exit(1);
});
