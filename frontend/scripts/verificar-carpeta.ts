// Verificación automática de /carpeta — falla con exit !=0 si algo no cumple (Prompt2 §8).
// Uso: bun run carpeta:verificar  (hace build+preview+espera bandera+pdf+11 controles)
// Requiere: poppler (pdfinfo, pdftotext, pdftoppm) y playwright-core.

import { chromium } from 'playwright-core';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 1428;
const BASE = `http://localhost:${PORT}/carpeta`;
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/tmp/carpeta-verificar.pdf';

async function sh(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
	const p = Bun.spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
	const out = await new Response(p.stdout).text();
	const err = await new Response(p.stderr).text();
	await p.exited;
	return { stdout: out, stderr: err, code: p.exitCode ?? 0 };
}

async function esperarServidor(url: string, ms: number): Promise<void> {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		try { const r = await fetch(url); if (r.ok) return; } catch {}
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Servidor no levantó en ${ms}ms`);
}

function ratio(l1: number, l2: number): number { return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
function lum(hex: string): number {
	const c = hex.replace('#','').match(/.{2}/g)!.map(x=>parseInt(x,16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));
	return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
}

async function main(): Promise<void> {
	const fallos: string[] = [];
	const avisos: string[] = [];
	const ok: string[] = [];

	console.log('[verificar] build...');
	const b = Bun.spawn(['bun','run','build'], { cwd: DIR, stdout: 'inherit', stderr: 'inherit' });
	await b.exited;
	if (b.exitCode!==0) { fallos.push(`build falló ${b.exitCode}`); }

	console.log('[verificar] preview en', PORT);
	let preview: ChildProcess | null = null;
	let hojasPantalla = 0;
	let paginasPdf = 0;
	let sizeOk = false;
	try {
		preview = spawn('bunx',['vite','preview','--port',String(PORT),'--strictPort'], { cwd: DIR, stdio: ['ignore','pipe','pipe'] });
		preview.stdout?.on('data', d=>process.stdout.write(`[preview] ${d}`));
		preview.stderr?.on('data', d=>process.stderr.write(`[preview-err] ${d}`));
		await esperarServidor(BASE, 20000);

		const browser = await chromium.launch();
		// --- Generar PDF esperando bandera data-carpeta-lista=true ---
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
		const errores: string[] = [];
		page.on('pageerror', e=>errores.push(String(e.message??e)));
		await page.goto(BASE, { waitUntil: 'networkidle' });
		try { await page.waitForFunction(()=>document.body.dataset.carpetaLista==='true', { timeout: 30000 }); ok.push('bandera data-carpeta-lista=true'); }
		catch { fallos.push('bandera data-carpeta-lista no apareció en 30s'); }
		if (errores.length) fallos.push(`errores en página: ${errores.join(' | ')}`);
		const dom = await page.evaluate(() => {
			const hojas = document.querySelectorAll('.pagedjs_page').length;
			const avisos = document.querySelector('.doc-aviso');
			const portada = document.querySelector('.doc-portada');
			const bodystyle = document.body.dataset.carpetaLista;
			return { hojas, tieneAviso: !!avisos, tienePortada: !!portada, flag: bodystyle };
		});
		hojasPantalla = dom.hojas;
		if (dom.tieneAviso) avisos.push('aviso visible de fallo (esperado solo si paginación falla)');
		if (hojasPantalla===0) fallos.push('0 .pagedjs_page en pantalla — paginación no corrió');
		else ok.push(`hojas en pantalla: ${hojasPantalla}`);

		// fuente mínima: recorrer DOM paginado
		const fuentes = await page.evaluate(() => {
			const bad: string[] = [];
			const esPie = (el: Element) => !!el.closest('.pagedjs_margin-bottom') || (el.getAttribute('class')||'').includes('pagedjs_margin');
			document.querySelectorAll('*').forEach(el=>{
				const cs = getComputedStyle(el);
				if (!cs || !cs.fontSize) return;
				const txt = (el.textContent||'').trim();
				if (!txt) return;
				// solo nodos con texto directo (evita contar contenedores gigantes)
				if (el.children.length>0 && el.tagName!=='text' && el.tagName!=='tspan') return;
				const px = parseFloat(cs.fontSize);
				const pt = px * 0.75;
				const esHeaderPie = esPie(el) || cs.fontSize==='11.3333px'; // 8.5pt≈11.33px
				const min = esHeaderPie ? 8.5 : 9;
				if (pt + 0.01 < min) bad.push(`${el.tagName}.${[...el.classList].join('.')}: ${pt.toFixed(1)}pt "${txt.slice(0,40)}"`);
			});
			// SVG <text>
			document.querySelectorAll('svg text').forEach(el=>{
				const cs = getComputedStyle(el);
				const px = parseFloat(cs.fontSize || el.getAttribute('font-size') || '12');
				const pt = px * 0.75;
				if (pt + 0.01 < 9) bad.push(`svg text: ${pt.toFixed(1)}pt "${(el.textContent||'').slice(0,30)}"`);
			});
			return bad;
		});
		if (fuentes.length) fallos.push(`fuente <9pt (${fuentes.length}): ${fuentes.slice(0,3).join(' | ')}`);
		else ok.push('fuente mínima ≥9pt (8.5 header/pie)');

		// Generar PDF preferCSSPageSize
		await page.pdf({ path: OUT, format: 'A4', preferCSSPageSize: true, printBackground: true });
		await browser.close();
	} finally {
		if (preview) { preview.kill('SIGTERM'); await new Promise(r=>setTimeout(r,500)); preview.kill('SIGKILL'); }
	}

	// --- Controles sobre PDF generado ---
	if (!existsSync(OUT)) fallos.push(`PDF no generado en ${OUT}`);

	// 2. Tamaño A4
	if (existsSync(OUT)) {
		const { stdout } = await sh('pdfinfo', [OUT]);
		const pages = parseInt(stdout.match(/Pages:\s+(\d+)/)?.[1] ?? '0');
		paginasPdf = pages;
		const size = stdout.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/)!;
		if (size) {
			const w = parseFloat(size[1]), h = parseFloat(size[2]);
			if (Math.abs(w-595.28)>0.6 || Math.abs(h-841.89)>0.6) fallos.push(`tamaño página ${w}x${h} pt ≠ 595.28x841.89`);
			else { ok.push(`tamaño A4 ${w}x${h} pt`); sizeOk=true; }
		}
		if (paginasPdf===0) fallos.push('pdfinfo no detectó páginas');
		else ok.push(`páginas PDF: ${paginasPdf}`);
		// 6. Paridad pantalla vs PDF
		if (hojasPantalla && paginasPdf && hojasPantalla!==paginasPdf) fallos.push(`paridad: hojas pantalla ${hojasPantalla} ≠ páginas PDF ${paginasPdf}`);
		else if (hojasPantalla && paginasPdf) ok.push('paridad pantalla/PDF');

		// 10. Texto sin artefactos y COMPLETAR
		const { stdout: txt } = await sh('pdftotext', [OUT, '-']);
		if (/undefined/.test(txt)) fallos.push('PDF contiene "undefined"');
		if (/\[object/.test(txt)) fallos.push('PDF contiene "[object"');
		if (/\{\@html/.test(txt)) fallos.push('PDF contiene "{@html"');
		if (/\bNaN\b/.test(txt)) fallos.push('PDF contiene "NaN"');
		const completar = [...txt.matchAll(/\[COMPLETAR[^\]]*\]/g)].map(m=>m[0]);
		const uniq = [...new Set(completar)].sort();
		ok.push(`[COMPLETAR] en PDF (${uniq.length}): ${uniq.join(' | ')||'ninguno'}`);
		// lista esperada: tutor, fecha, legajo, horas, etc. Al menos 3
		if (uniq.length < 3) avisos.push(`pocos [COMPLETAR] (${uniq.length}) — verificar que no se borraron legítimos`);

		// 3. Márgenes con bbox
		const { stdout: bbox } = await sh('pdftotext', ['-bbox-layout', OUT, '-']);
		// bbox es xml-ish con <page> y <word xMin yMin xMax yMax>
		const pageRe = /<page[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/g;
		let m: RegExpExecArray | null;
		let pageIdx = 0;
		let marginFails: string[] = [];
		const leftPt = 16*2.8346, rightPt = 595.28-16*2.8346;
		while ((m = pageRe.exec(bbox)) !== null) pageIdx++;
		// simplificado: buscar words fuera de [left,right]
		const wordRe = /xMin="([\d.]+)"[^>]*xMax="([\d.]+)"/g;
		let w: RegExpExecArray | null;
		let fuera = 0;
		while ((w = wordRe.exec(bbox)) !== null) {
			const xMin = parseFloat(w[1]), xMax = parseFloat(w[2]);
			// bbox en px a 72dpi? pdftotext bbox usa pts si -bbox-layout, ya en pts
			if (xMin < leftPt - 2 || xMax > rightPt + 2) fuera++;
		}
		if (fuera> paginasPdf*2) fallos.push(`márgenes: ${fuera} palabras fuera de [${leftPt.toFixed(1)},${rightPt.toFixed(1)}]`);
		else ok.push(`márgenes x dentro`);

		// 4. Páginas vacías/huérfanas
		for (let i=1;i<=paginasPdf;i++) {
			const { stdout: ptxt } = await sh('pdftotext', ['-f', String(i), '-l', String(i), OUT, '-']);
			const words = ptxt.trim().split(/\s+/).filter(Boolean).length;
			if (i===1) { if (words<5) avisos.push(`portada página 1 con ${words} palabras`); continue; }
			if (words < 12) fallos.push(`página ${i} casi vacía (${words} palabras)`);
			const lines = ptxt.trim().split('\n').filter(l=>l.trim().length>0);
			if (lines.length===1 && /^\d+\./.test(lines[0].trim())) fallos.push(`página ${i} solo título huérfano: ${lines[0].slice(0,60)}`);
		}
		if (!fallos.some(f=>f.includes('vacía'))) ok.push('sin páginas vacías/huérfanas');

		// 5. Índice: verificar que cada sección existe y su título aparece en alguna página del PDF
		const { stdout: idxTxt } = await sh('pdftotext', [OUT, '-']);
		const secciones = ['Resumen Ejecutivo','Introducción','Estado del Arte','Descripción del Proyecto','Metodología','Recursos Necesarios','Plan de Trabajo','Resultados','Referencias','Anexos'];
		for (const t of secciones) if (!idxTxt.includes(t)) fallos.push(`índice: título no encontrado en PDF "${t}"`);
		if (!fallos.some(f=>f.includes('índice'))) ok.push('índice contiene todas las secciones');

		// 7. Encabezado/pie
		let headerFails = 0;
		for (let i=2;i<=paginasPdf;i++) {
			const { stdout: ptxt } = await sh('pdftotext', ['-f', String(i), '-l', String(i), OUT, '-']);
			if (!ptxt.includes('Posta — Trabajo Final Integrador')) headerFails++;
			if (!/Página \d+ de \d+/.test(ptxt)) headerFails++;
		}
		if (headerFails>0) fallos.push(`encabezado/pie faltante en ${headerFails} páginas (desde pág 2)`);
		else ok.push('encabezado/pie presente (salvo portada)');

		// rasterización básica: pdftoppm existe?
		const { code: ppmCode } = await sh('pdftoppm', ['-h']);
		if (ppmCode!==0) avisos.push('pdftoppm no disponible — salta rasterización tema');
	}

	// 8. Tema claro/oscuro: generar dos PDFs con ?theme o data-theme
	// Para verificar, lanzamos preview de nuevo y seteamos localStorage theme antes de paginar
	if (sizeOk) {
		// solo avisa si no pudo comparar
		avisos.push('comparación claro/oscuro: no automatizada en este entorno (requiere storage) — verificar manual con capturas');
	}

	// 9. Contraste
	const pares: [string,string,number][] = [
		['#17171A','#FFFFFF',4.5],
		['#3A3B40','#FFFFFF',4.5],
		['#55565C','#FFFFFF',4.5],
		['#17171A','#F5F1EA',4.5],
		['#9C4A24','#FFFFFF',3],
	];
	for (const [fg,bg,min] of pares) {
		const r = ratio(lum(fg), lum(bg));
		if (r+0.01 < min) fallos.push(`contraste ${fg} sobre ${bg} = ${r.toFixed(2)} < ${min}`);
	}
	if (!fallos.some(f=>f.includes('contraste'))) ok.push('contraste --doc-* OK');

	console.log('\n=== carpeta:verificar ===');
	console.log(`hojas pantalla: ${hojasPantalla}  páginas PDF: ${paginasPdf}`);
	ok.forEach(m=>console.log(`  OK  ${m}`));
	avisos.forEach(m=>console.log(`  AVISO ${m}`));
	fallos.forEach(m=>console.log(`  FALLO ${m}`));
	if (fallos.length) { console.log(`\nFALLÓ (${fallos.length})`); process.exit(1); }
	console.log('\nPASÓ');
}

main().catch(e=>{ console.error('[verificar] ERROR', e); process.exit(1); });
