// Verificación automática de /carpeta/fuente — falla con exit !=0 si algo no cumple.
// Uso: bun run carpeta:verificar (build+preview+bandera+pdf+controles)
// Requiere: poppler (pdfinfo, pdftotext).
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const PORT = 1428;
const BASE = `http://localhost:${PORT}/carpeta/fuente`;
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/tmp/carpeta-verificar.pdf';

const sh = async (cmd: string, args: string[]) => {
	const p = Bun.spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
	const out = await new Response(p.stdout).text();
	const err = await new Response(p.stderr).text();
	await p.exited;
	return { stdout: out, stderr: err, code: p.exitCode ?? 0 };
};

const esperarServidor = async (url: string, ms: number): Promise<void> => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		try {
			const r = await fetch(url);
			if (r.ok) return;
		} catch { /* reintentar */ }
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Servidor no levantó en ${ms}ms`);
};

const main = async (): Promise<void> => {
	const fallos: string[] = [];
	const ok: string[] = [];
	console.log('[verificar] build...');
	const b = Bun.spawn(['bun', 'run', 'build'], { cwd: DIR, stdout: 'inherit', stderr: 'inherit' });
	await b.exited;
	if (b.exitCode !== 0) fallos.push(`build falló ${b.exitCode}`);
	let preview: ChildProcess | null = null;
	let hojasPantalla = 0;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: DIR, stdio: ['ignore', 'pipe', 'pipe'] });
		await esperarServidor(BASE, 20000);
		await conPagina(9346, async ({ send, expr }) => {
			await send('Page.navigate', { url: BASE });
			let lista = false;
			for (let i = 0; i < 15; i++) {
				await Bun.sleep(2000);
				if ((await expr(`document.body.dataset.carpetaLista === 'true'`)) === true) { lista = true; break; }
			}
			if (lista) ok.push('bandera data-carpeta-lista=true');
			else fallos.push('bandera data-carpeta-lista no apareció en 30s');
			hojasPantalla = (await expr(`document.querySelectorAll('.pagedjs_page').length`)) ?? 0;
			if (hojasPantalla === 0) fallos.push('0 .pagedjs_page en pantalla');
			else ok.push(`hojas en pantalla: ${hojasPantalla}`);
			const pdf = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
			await Bun.write(OUT, Buffer.from(pdf.data, 'base64'));
		});
	} finally {
		if (preview) { preview.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 500)); preview.kill('SIGKILL'); }
	}
	if (!existsSync(OUT)) fallos.push(`PDF no generado en ${OUT}`);
	else {
		const { stdout } = await sh('pdfinfo', [OUT]);
		const pages = parseInt(stdout.match(/Pages:\s+(\d+)/)?.[1] ?? '0');
		const size = stdout.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
		if (size) {
			const w = parseFloat(size[1]);
			const h = parseFloat(size[2]);
			if (Math.abs(w - 595.28) > 0.6 || Math.abs(h - 841.89) > 0.6) fallos.push(`tamaño ${w}x${h} ≠ A4`);
			else ok.push(`tamaño A4 ${w}x${h}`);
		}
		if (pages === 0) fallos.push('pdfinfo no detectó páginas');
		else ok.push(`páginas PDF: ${pages}`);
		if (hojasPantalla && pages && hojasPantalla !== pages) fallos.push(`paridad: pantalla ${hojasPantalla} ≠ PDF ${pages}`);
		else if (hojasPantalla && pages) ok.push('paridad pantalla/PDF');
		const { stdout: txt } = await sh('pdftotext', [OUT, '-']);
		if (/undefined/.test(txt)) fallos.push('PDF contiene "undefined"');
		if (/\[object/.test(txt)) fallos.push('PDF contiene "[object"');
		if (/\bNaN\b/.test(txt)) fallos.push('PDF contiene "NaN"');
		for (let i = 2; i <= pages; i++) {
			const { stdout: ptxt } = await sh('pdftotext', ['-f', String(i), '-l', String(i), OUT, '-']);
			const words = ptxt.trim().split(/\s+/).filter(Boolean).length;
			if (words < 12) fallos.push(`página ${i} casi vacía (${words} palabras)`);
		}
		const secciones = ['Resumen Ejecutivo', 'Introducción', 'Estado del Arte', 'Descripción del Proyecto', 'Metodología', 'Recursos Necesarios', 'Plan de Trabajo', 'Tablero Kanban', 'Resultados', 'Manual de usuario', 'Referencias', 'Anexos'];
		for (const t of secciones) if (!txt.includes(t)) fallos.push(`título no encontrado "${t}"`);
		if (!fallos.some((f) => f.includes('título'))) ok.push('todas las secciones presentes');
		let headerFails = 0;
		for (let i = 2; i <= pages; i++) {
			const { stdout: ptxt } = await sh('pdftotext', ['-f', String(i), '-l', String(i), OUT, '-']);
			if (!ptxt.includes('Posta — Trabajo Final Integrador')) headerFails++;
			if (!/Página \d+ de \d+/.test(ptxt)) headerFails++;
		}
		if (headerFails > 0) fallos.push(`encabezado/pie faltante en ${headerFails} páginas`);
		else ok.push('encabezado/pie presente (salvo portada)');
		for (const clave of ['PERT', 'Planning póker', 'Puntos de función', 'Análoga', 'Tablero Kanban', 'Marco teórico']) {
			if (!txt.includes(clave)) fallos.push(`contenido nuevo ausente "${clave}"`);
		}
		if (!fallos.some((f) => f.includes('contenido nuevo'))) ok.push('contenido nuevo presente (PERT/póker/PF/análoga/tablero/marco)');
	}
	console.log('\n=== carpeta:verificar ===');
	ok.forEach((m) => console.log(`  OK  ${m}`));
	fallos.forEach((m) => console.log(`  FALLO ${m}`));
	if (fallos.length) { console.log(`\nFALLÓ (${fallos.length})`); process.exit(1); }
	console.log('\nPASÓ');
};

main().catch((e) => { console.error('[verificar] ERROR', e); process.exit(1); });
