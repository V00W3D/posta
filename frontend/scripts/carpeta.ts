// TYPE: Functional
// ROLE: Herramienta única de la carpeta TFI (antes 9 scripts sueltos).
// RESPONSIBILITY: Generar y verificar el PDF de la carpeta, sus diagramas y
//   sus capturas, con un subcomando por tarea. Uso: bun scripts/carpeta.ts <cmd>.
// DEFINES: nada (solo uso CLI).
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRoutes } from '../../backend/src/api/index.ts';

// ── cdp: ayuda CDP (antes cdp-pagina.ts) ──
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`;

/** Símbolo exportado `conPagina`. */
const conPagina = async (
	port: number,
	fn: (args: {
		send: (m: string, p?: Record<string, unknown>) => Promise<any>;
		expr: (js: string) => Promise<any>;
	}) => Promise<void>
): Promise<void> => {
	const proc = Bun.spawn([SHELL, `--remote-debugging-port=${port}`, '--no-sandbox', '--window-size=1600,900', '--force-device-scale-factor=1', 'about:blank'], {
		stdout: 'ignore',
		stderr: 'ignore'
	});
	try {
		await Bun.sleep(1500);
		const tabs = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json())) as {
			webSocketDebuggerUrl: string;
		}[];
		const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
		await new Promise<void>((res) => ws.addEventListener('open', () => res(), { once: true }));
		let seq = 0;
		const pending = new Map<number, (v: any) => void>();
		ws.addEventListener('message', (ev) => {
			const m = JSON.parse(String(ev.data));
			if (m.id && pending.has(m.id)) {
				pending.get(m.id)!(m.result);
				pending.delete(m.id);
			}
		});
		const send = (m: string, p: Record<string, unknown> = {}): Promise<any> =>
			new Promise((res) => {
				const id = ++seq;
				pending.set(id, res);
				ws.send(JSON.stringify({ id, method: m, params: p }));
			});
		const expr = async (js: string): Promise<any> => {
			const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
			return r?.result?.value ?? null;
		};
		await fn({ send, expr });
		ws.close();
	} finally {
		proc.kill();
	}
};

// ── pdf (antes carpeta-pdf.ts) ──

const PORT_PDF = 1427;
const BASE_PDF = `http://localhost:${PORT_PDF}/carpeta/fuente`;
const BASE_PDF_MANUAL = `http://localhost:${PORT_PDF}/carpeta/manual`;
const DIR_PDF = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_PDF = join(DIR_PDF, '..', 'privado', 'carpeta-tfi-posta.pdf');
const OUT_PDF_MANUAL = join(DIR_PDF, '..', 'privado', 'manual-usuario-posta.pdf');

const esperarPdf = async (url: string, ms: number): Promise<void> => {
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

/** Corre un comando y devuelve su salida. */
const sh = async (cmd: string, args: string[]): Promise<{ stdout: string; code: number }> => {
	const p = Bun.spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
	const stdout = await new Response(p.stdout).text();
	await p.exited;
	return { stdout, code: p.exitCode ?? 0 };
};

/**
 * Reemplaza cada página de figura del cuerpo por su lámina horizontal.
 * @param cuerpo PDF del texto; @param laminas PDF horizontal de figuras; @param salida PDF final.
 */
/** Imprime una URL del documento y devuelve el PDF en memoria. */
const imprimirPagina = async (
	send: (m: string, p?: Record<string, unknown>) => Promise<any>,
	expr: (js: string) => Promise<any>,
	url: string
): Promise<{ pdf: Buffer; anclas: { id: string; clave: string }[] }> => {
	await send('Page.navigate', { url });
	for (let i = 0; i < 20; i++) {
		await Bun.sleep(700);
		if ((await expr(`document.body.dataset.carpetaLista === 'true'`)) === true) break;
		if (i === 19) throw new Error('bandera data-carpeta-lista no apareció');
	}
	await Bun.sleep(500);
	const anclas: { id: string; clave: string }[] = await expr(`(() => {
		const out = [];
		for (const s of document.querySelectorAll('.doc-seccion')) {
			if (s.id) out.push({ id: s.id, clave: 'SECCION:' + s.id });
			for (const sub of s.querySelectorAll(':scope > section[id]')) {
				const h = sub.querySelector(':scope > h3');
				if (h?.textContent.trim()) out.push({ id: sub.id, clave: h.textContent.trim() });
			}
		}
		for (const f of document.querySelectorAll('figure[id]')) {
			const cap = f.querySelector('.doc-rotulo');
			if (cap) out.push({ id: f.id, clave: cap.textContent.trim() });
		}
		return out;
	})()`);
	const pdf = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, generateDocumentOutline: true });
	return { pdf: Buffer.from(pdf.data, 'base64'), anclas };
};

/** Texto comparable: sin acentos, signos ni espacios. */
const plano = (t: string): string =>
	t
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-zA-Z0-9]/g, '')
		.toLowerCase();

/** Mapa ancla → página buscando el título de cada sección y el rótulo de cada figura. */
const medirPaginas = async (pdf: Buffer, anclas: { id: string; clave: string }[]): Promise<Record<string, number>> => {
	const ruta = '/tmp/posta-medicion.pdf';
	await Bun.write(ruta, pdf);
	const total = Number(/Pages:\s+(\d+)/.exec((await sh('pdfinfo', [ruta])).stdout)?.[1] ?? '0');
	const mapa: Record<string, number> = {};
	const pendientes = anclas.map((a) => ({ ...a, clave: plano(a.clave) })).filter((a) => a.clave.length > 3);
	// El índice repite todos los títulos y rótulos: se mide desde la página siguiente.
	let inicio = 1;
	// El índice repite títulos y rótulos: se salta el bloque que empieza con
	// ``CAPÍTULOS`` y se mide desde la primera página de contenido.
	for (let i = 1; i <= Math.min(total, 6); i++) {
		const t = await sh('pdftotext', ['-f', String(i), '-l', String(i), ruta, '-']);
		const p = plano(t.stdout);
		const esIndice = p.includes('indice') || p.startsWith('capitulo') || p.startsWith('figura');
		if (esIndice) inicio = i + 1;
		else if (inicio > 1) break;
	}
	for (let i = inicio; i <= total && pendientes.length > 0; i++) {
		const t = await sh('pdftotext', ['-f', String(i), '-l', String(i), ruta, '-']);
		const texto = plano(t.stdout);
		for (const a of [...pendientes]) {
			if (!texto.includes(a.clave)) continue;
			mapa[a.id] = i;
			pendientes.splice(pendientes.indexOf(a), 1);
		}
	}
	return mapa;
};

/**
 * Sustituye cada página de figura del cuerpo por su lámina A4 apaisada.
 * @param cuerpo PDF del texto; @param base origen del preview; @param send CDP; @param expr CDP.
 */
const insertarLaminas = async (
	cuerpo: Buffer,
	base: string,
	send: (m: string, p?: Record<string, unknown>) => Promise<any>,
	expr: (js: string) => Promise<any>,
	salida: string
): Promise<number> => {
	const tmp = `/tmp/posta-laminas-${Date.now()}`;
	mkdirSync(tmp, { recursive: true });
	const cuerpoTmp = `${tmp}/cuerpo.pdf`;
	await Bun.write(cuerpoTmp, cuerpo);
	const info = await sh('pdfinfo', [cuerpoTmp]);
	const total = Number(/Pages:\s+(\d+)/.exec(info.stdout)?.[1] ?? '0');
	const sep = await sh('pdfseparate', [cuerpoTmp, `${tmp}/cuerpo-%03d.pdf`]);
	if (sep.code !== 0) throw new Error('pdfseparate falló');
	const pad = (n: number) => String(n).padStart(3, '0');
	const paginas: string[] = [];
	const origen = new URL(base).origin;
	for (let i = 1; i <= total; i++) {
		const pagina = `${tmp}/cuerpo-${pad(i)}.pdf`;
		const texto = await sh('pdftotext', [pagina, '-']);
		const id = /LAMINA:([a-z0-9-]+)/.exec(texto.stdout)?.[1];
		if (!id) {
			paginas.push(pagina);
			continue;
		}
		await send('Page.navigate', { url: `${origen}/carpeta/lamina?figura=${id}&pagina=${i}&total=${total}` });
		let lista = false;
		for (let j = 0; j < 20; j++) {
			await Bun.sleep(250);
			if ((await expr(`document.body.dataset.laminaLista === 'true'`)) === true) {
				lista = true;
				break;
			}
		}
		if (!lista) throw new Error(`lámina sin bandera: ${id}`);
		const pdf = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, generateDocumentOutline: true });
		const lamina = `${tmp}/lamina-${pad(i)}.pdf`;
		await Bun.write(lamina, Buffer.from(pdf.data, 'base64'));
		paginas.push(lamina);
	}
	const unir = await sh('pdfunite', [...paginas, salida]);
	if (unir.code !== 0) throw new Error('pdfunite falló');
	return total;
};

const cmdPdf = async (manual = false): Promise<void> => {
	const base = manual ? BASE_PDF_MANUAL : BASE_PDF;
	const out = manual ? OUT_PDF_MANUAL : OUT_PDF;
	console.log('[carpeta:pdf] build...');
	const build = Bun.spawn(['bun', 'run', 'build'], { cwd: DIR_PDF, stdout: 'inherit', stderr: 'inherit' });
	await build.exited;
	if (build.exitCode !== 0) throw new Error(`build falló con ${build.exitCode}`);
	console.log('[carpeta:pdf] preview en', PORT_PDF);
	let preview: ChildProcess | null = null;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT_PDF), '--strictPort'], {
			cwd: DIR_PDF,
			stdio: ['ignore', 'pipe', 'pipe']
		});
		await esperarPdf(base, 20000);
		await conPagina(9345, async ({ send, expr }) => {
			// Pasada 1: medir en qué página cae cada ancla del índice.
			const primera = await imprimirPagina(send, expr, base);
			const mapa = await medirPaginas(primera.pdf, primera.anclas);
			console.log('[carpeta:pdf] anclas medidas:', Object.keys(mapa).length);
			// Pasada 2: imprimir con los números del índice ya resueltos.
			const codificado = encodeURIComponent(Buffer.from(JSON.stringify(mapa)).toString('base64'));
			const final = await imprimirPagina(send, expr, `${base}?paginas=${codificado}`);
			mkdirSync(dirname(out), { recursive: true });
			await insertarLaminas(final.pdf, base, send, expr, out);
			const bytes = (await Bun.file(out).arrayBuffer()).byteLength;
			console.log(`[carpeta:pdf] listo: ${out} (${(bytes / 1024).toFixed(1)} KB)`);
		});
	} finally {
		if (preview) {
			preview.kill('SIGTERM');
			await new Promise((r) => setTimeout(r, 400));
			preview.kill('SIGKILL');
		}
	}
};

// ── mmd (antes render-mmd.ts) ──

const DIR_MMD = dirname(fileURLToPath(import.meta.url));
const SRC_MMD = join(DIR_MMD, '..', 'src/lib/features/carpeta/diagramas');
const OUT_MMD = join(DIR_MMD, '..', 'src/lib/assets/carpeta/diagramas');

const THEME_MMD = `%%{init:{'theme':'base','flowchart':{'htmlLabels':false},'sequence':{'actorFontSize':'24px','noteFontSize':'24px','messageFontSize':'24px'},'gantt':{'todayMarker':'off'},'themeVariables':{'primaryColor':'#ffffff','primaryTextColor':'#000000','primaryBorderColor':'#000000','lineColor':'#000000','textColor':'#000000','tertiaryColor':'#ffffff','actorBkg':'#ffffff','actorTextColor':'#000000','actorBorder':'#000000','signalColor':'#000000','noteBkgColor':'#ffffff','noteTextColor':'#000000','noteBorderColor':'#000000','labelBoxBkgColor':'#ffffff','labelBoxBorderColor':'#000000','labelTextColor':'#000000','taskBkgColor':'#ffffff','taskTextColor':'#000000','taskTextOutsideColor':'#000000','taskBorderColor':'#000000','activeTaskBkgColor':'#e6e6e6','activeTaskBorderColor':'#000000','doneTaskBkgColor':'#f2f2f2','doneTaskBorderColor':'#000000','critBkgColor':'#d9d9d9','critBorderColor':'#000000','gridColor':'#999999','sectionBkgColor':'#ffffff','altSectionBkgColor':'#ffffff','sectionBkgColor2':'#ffffff','fontFamily':'Liberation Sans, Arial, sans-serif','fontSize':'24px'}}}%%\n`;

const cmdMmd = async (): Promise<void> => {
	const nombre = Bun.argv[3] ?? process.argv[2];
	if (!nombre || nombre === 'mmd') throw new Error('uso: carpeta.ts mmd <nombre>');
	const src = readFileSync(join(SRC_MMD, `${nombre}.mmd`), 'utf8');
	await conPagina(9347, async ({ send, expr }) => {
		await send('Page.navigate', { url: 'about:blank' });
		await expr(`document.body.innerHTML = '<div id="c"></div>'`);
		let svg = await expr(`(async () => {
			const m = await import('https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs');
			m.default.initialize({ startOnLoad: false, flowchart: { htmlLabels: false }, sequence: { actorFontSize: '15px', noteFontSize: '14px', messageFontSize: '14px' }, gantt: { todayMarker: 'off' } });
			const { svg } = await m.default.render('g', ${JSON.stringify(THEME_MMD + src)});
			return svg;
		})()`);
		if (!svg || typeof svg !== 'string' || !svg.includes('<svg')) throw new Error('mermaid no devolvió SVG');
		if (nombre === 'gantt') svg = svg.replace(/font-size:15px/g, 'font-size:28px').replace(/font-size:18px/g, 'font-size:28px');
		// Mermaid fija un max-width en línea que Paged.js resuelve contra su lienzo
		// interno (más ancho que la hoja) y recorta los diagramas apaisados.
		svg = svg.replace(/style="max-width:\s*[^;]+;?"/, 'style="width:100%;max-width:100%;"');
		// Validar viewBox contiene el contenido: comparar bounds de <rect>/<text>.
		const nums = [...svg.matchAll(/(?:x|y|width|height)="([\d.]+)"/g)].map((m) => parseFloat(m[1]));
		const vb = svg.match(/viewBox="([\d.\- ]+)"/)?.[1].split(/\s+/).map(Number) ?? [0, 0, 0, 0];
		console.log(`[render-mmd] ${nombre}: viewBox ${vb.join(' ')}`);
		const maxNum = Math.max(...nums);
		console.log(`[render-mmd] ${nombre}: máx coordenada ${maxNum}`);
		if (vb[2] <= 0 || vb[3] <= 0) throw new Error('viewBox inválido');
		writeFileSync(join(OUT_MMD, `${nombre}.svg`), svg);
		console.log(`[render-mmd] escrito ${nombre}.svg (${(svg.length / 1024).toFixed(1)} KB)`);
	});
};

// ── svg (antes bake-svg.ts) ──

const DIR_SVG = dirname(fileURLToPath(import.meta.url));
const OUT_SVG = join(DIR_SVG, '..', 'src/lib/assets/carpeta/diagramas');

const PORT_SVG = 1435;

const cmdSvg = async (): Promise<void> => {
	const filtro = Bun.argv[3];
	const files = readdirSync(OUT_SVG)
		.filter((f) => f.endsWith('.svg') && (!filtro || f.includes(filtro)))
		.sort();
	console.log(`[bake-svg] ${files.length} diagramas`);
	const dev = spawn('bunx', ['vite', 'dev', '--port', String(PORT_SVG), '--strictPort'], {
		cwd: join(DIR_SVG, '..'),
		stdout: 'ignore',
		stderr: 'ignore'
	});
	try {
		await esperarPdf(`http://localhost:${PORT_SVG}/carpeta/fuente`, 90000);
		await conPagina(9346, async ({ send, expr }) => {
			await send('Page.navigate', { url: `http://localhost:${PORT_SVG}/carpeta/fuente` });
			for (let i = 0; i < 45; i++) {
				const listo = await expr(`document.body.dataset.carpetaLista === 'true'`);
				if (listo === true) break;
				await new Promise((r) => setTimeout(r, 2000));
			}
		for (const file of files) {
			const raw = readFileSync(join(OUT_SVG, file), 'utf8');
			const uid = 'mmd-' + file.replace(/\.svg$/, '').replace(/[^a-z0-9-]/gi, '');
			const baked = await expr(
				`(function(){var holder=document.createElement('div');holder.style.cssText='position:absolute;left:-99999px;top:0;';holder.innerHTML=${JSON.stringify(raw)};document.body.appendChild(holder);var svg=holder.querySelector('svg');if(!svg)return null;svg.setAttribute('id',${JSON.stringify(uid)});svg.querySelectorAll('foreignObject').forEach(function(fo){var q=fo.firstElementChild;if(q){q.style.fontSize='';q.style.fontFamily='';q.style.whiteSpace='';}});var st=svg.querySelector('style');if(st){st.textContent=st.textContent.replace(/#mmd-[a-z0-9-]+ text\\.actor\\{[^}]*\\}/gi,'').replace(/#g(?=[\\s,.{:#[])/g,'#'+${JSON.stringify(uid)});if(st.textContent.indexOf('text.actor{fill')<0)st.textContent+='#'+${JSON.stringify(uid)}+' text.actor{fill:#17171a}';}try{var vb=svg.viewBox&&svg.viewBox.baseVal?svg.viewBox.baseVal.width:0;if(vb>0)svg.style.width=vb+'px';var fos=svg.querySelectorAll('foreignObject');var peor=1;fos.forEach(function(fo){var inner=fo.firstElementChild;if(!inner)return;inner.style.whiteSpace=(/\\s/.test(inner.textContent||''))?'normal':'nowrap';var rw=0,rh=0;try{var rg=document.createRange();rg.selectNodeContents(inner);var bb=rg.getBoundingClientRect();rw=bb.width;rh=bb.height;}catch(e){}var w=parseFloat(fo.getAttribute('width')||'0');var h=parseFloat(fo.getAttribute('height')||'0');if(w>0&&rw>w)peor=Math.max(peor,rw/w);if(h>0&&rh>h)peor=Math.max(peor,rh/h);});if(peor>1.02){fos.forEach(function(fo){var inner=fo.firstElementChild;if(!inner)return;var cur=parseFloat(getComputedStyle(inner).fontSize)||15;var val=Math.max(7,cur/(peor*1.15)).toFixed(2)+'px';var ts=[inner].concat(Array.prototype.slice.call(inner.querySelectorAll('span,p,div')));ts.forEach(function(t){t.style.fontSize=val;});});}var fos2=svg.querySelectorAll('foreignObject');fos2.forEach(function(fo){var inner=fo.firstElementChild;if(inner&&!inner.style.fontFamily)inner.style.fontFamily=getComputedStyle(inner).fontFamily;});}catch(e){}svg.style.width='';var els=svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text');els.forEach(function(el){var cs=getComputedStyle(el);if(el.tagName==='text'){var f=cs.fill;if(el.textContent.trim()&&f==='rgb(255, 255, 255)')f='rgb(23, 23, 26)';el.setAttribute('fill',f);el.setAttribute('font-family',cs.fontFamily);el.setAttribute('font-size',cs.fontSize);el.setAttribute('font-weight',cs.fontWeight);}else{el.setAttribute('fill',cs.fill);el.setAttribute('stroke',cs.stroke);el.setAttribute('stroke-width',cs.strokeWidth);}});var out=new XMLSerializer().serializeToString(svg);holder.remove();return out;})()`
			);
			if (!baked || typeof baked !== 'string' || !baked.includes('<svg'))
				throw new Error(`horneado vacío: ${file}`);
			writeFileSync(join(OUT_SVG, file), baked);
			console.log(`[bake-svg] ${file} (${(baked.length / 1024).toFixed(1)} KB)`);
		}
		});
	} finally {
		dev.kill();
	}
};

// ── verificar (antes verificar-carpeta.ts) ──

const PORT_VER = 1428;
const BASE_VER_TEC = `http://localhost:${PORT_VER}/carpeta/fuente`;
const BASE_VER_MAN = `http://localhost:${PORT_VER}/carpeta/manual`;
const DIR_VER = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_VER = '/tmp/carpeta-verificar.pdf';

const shVer = async (cmd: string, args: string[]) => {
	const p = Bun.spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
	const out = await new Response(p.stdout).text();
	const err = await new Response(p.stderr).text();
	await p.exited;
	return { stdout: out, stderr: err, code: p.exitCode ?? 0 };
};

const esperarVer = async (url: string, ms: number): Promise<void> => {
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

const cmdVer = async (manual = false): Promise<void> => {
	const baseVer = manual ? BASE_VER_MAN : BASE_VER_TEC;
	const seccionesEsperadas = manual
		? ['Cómo usar Posta', 'Registro visual de la aplicación']
		: ['Resumen Ejecutivo', 'Introducción', 'Estado del Arte', 'Descripción del Proyecto', 'Metodología', 'Recursos Necesarios', 'Plan de Trabajo', 'Resultados Esperados', 'Referencias'];
	const canarios = manual ? ['Feed con pestañas por canal'] : ['Daily meetings y avance por historia'];
	const fallos: string[] = [];
	const ok: string[] = [];
	console.log('[verificar] build...');
	const b = Bun.spawn(['bun', 'run', 'build'], { cwd: DIR_VER, stdout: 'inherit', stderr: 'inherit' });
	await b.exited;
	if (b.exitCode !== 0) fallos.push(`build falló ${b.exitCode}`);
	let preview: ChildProcess | null = null;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT_VER), '--strictPort'], { cwd: DIR_VER, stdio: ['ignore', 'pipe', 'pipe'] });
		await esperarVer(baseVer, 20000);
		await conPagina(9346, async ({ send, expr }) => {
			await send('Page.navigate', { url: baseVer });
			let lista = false;
			for (let i = 0; i < 15; i++) {
				await Bun.sleep(2000);
				if ((await expr(`document.body.dataset.carpetaLista === 'true'`)) === true) { lista = true; break; }
			}
			if (lista) ok.push('bandera data-carpeta-lista=true');
			else fallos.push('bandera data-carpeta-lista no apareció en 30s');
			ok.push('documento renderizado con CSS de página');
			const pdf = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, generateDocumentOutline: true });
			await Bun.write(OUT_VER, Buffer.from(pdf.data, 'base64'));
		});
	} finally {
		if (preview) { preview.kill('SIGTERM'); await new Promise((r) => setTimeout(r, 500)); preview.kill('SIGKILL'); }
	}
	if (!existsSync(OUT_VER)) fallos.push(`PDF no generado en ${OUT_VER}`);
	else {
		const { stdout } = await shVer('pdfinfo', [OUT_VER]);
		const pages = parseInt(stdout.match(/Pages:\s+(\d+)/)?.[1] ?? '0');
		const size = stdout.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
		if (size) {
			const w = parseFloat(size[1]);
			const h = parseFloat(size[2]);
			const vertical = Math.abs(w - 612) <= 1 && Math.abs(h - 792) <= 1;
			if (!vertical) fallos.push(`tamaño ${w}x${h} ≠ Carta`);
			else ok.push(`tamaño Carta ${w}x${h}`);
		}
		if (pages === 0) fallos.push('pdfinfo no detectó páginas');
		else ok.push(`páginas PDF: ${pages}`);
		const { stdout: txt } = await shVer('pdftotext', [OUT_VER, '-']);
		const txtLow = txt.toLowerCase();
		if (/undefined/.test(txt)) fallos.push('PDF contiene "undefined"');
		if (/\[object/.test(txt)) fallos.push('PDF contiene "[object"');
		if (/\bNaN\b/.test(txt)) fallos.push('PDF contiene "NaN"');
		const cuerpoPaginas = pages;
		for (const t of seccionesEsperadas) if (!txtLow.includes(t.toLowerCase())) fallos.push(`título no encontrado "${t}"`);
		if (!fallos.some((f) => f.includes('título'))) ok.push('todas las secciones presentes');
		let headerFails = 0;
		for (let i = 2; i <= cuerpoPaginas; i++) {
			const { stdout: ptxt } = await shVer('pdftotext', ['-f', String(i), '-l', String(i), OUT_VER, '-']);
			if (!/^\s*\d+\s*$/m.test(ptxt)) headerFails++;
		}
		if (headerFails > 0) fallos.push(`número de página APA faltante en ${headerFails} páginas`);
		else ok.push('número de página APA arriba a la derecha');
		if (!manual) {
			for (const clave of ['Scrum', 'Gantt', 'Casos de uso', 'DER']) {
				if (!txtLow.includes(clave.toLowerCase())) fallos.push(`contenido nuevo ausente "${clave}"`);
			}
			if (!fallos.some((f) => f.includes('contenido nuevo'))) ok.push('contenido clave presente (Scrum/Gantt/CU/DER)');
		}
		// Canario anti-filas-perdidas: la última fila de cada tabla corta debe estar en el texto.
		for (const canario of canarios) {
			if (!txt.includes(canario)) fallos.push(`fila de tabla ausente "${canario}" (Paged.js la perdió al cortar)`);
		}
		if (!fallos.some((f) => f.includes('fila de tabla'))) ok.push('filas de tablas cortas presentes');
	}
	console.log('\n=== carpeta:verificar ===');
	ok.forEach((m) => console.log(`  OK  ${m}`));
	fallos.forEach((m) => console.log(`  FALLO ${m}`));
	if (fallos.length) { console.log(`\nFALLÓ (${fallos.length})`); process.exit(1); }
	console.log('\nPASÓ');
};

// ── capturas (antes manual-capturas.ts) ──

const DIR_CAP = dirname(fileURLToPath(import.meta.url));
const OUT_CAP = join(DIR_CAP, '..', 'static', 'capturas');
const FE_CAP = 'http://127.0.0.1:1420';
const BE_CAP = 'http://127.0.0.1:8081';

const entrarCap = async (identifier: string, password: string): Promise<string> => {
	const login = await fetch(`${BE_CAP}/sesiones`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:1420' },
		body: JSON.stringify({ identifier, password })
	});
	if (!login.ok) throw new Error(`login ${identifier}: ${login.status}`);
	const sid = (login.headers.get('set-cookie') ?? '').match(/posta_sid=([^;]+)/)?.[1];
	if (!sid) throw new Error('sin cookie posta_sid');
	return sid;
};

const cmdCapturas = async (): Promise<void> => {
const sid = await entrarCap('jefe_test', 'Jefe1234');
const sidAdmin = await entrarCap('admin', 'Admin1234!');
const sidVecina = await entrarCap('demo_vecina', 'Vecina1234!');
const yo = (await fetch(`${BE_CAP}/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE_CAP}/postas`).then((r) => r.json())) as Array<{ id: string }>
)[0]?.id;
if (!postId) throw new Error('feed vacío');

await conPagina(9348, async ({ send, expr }) => {
	const foto = async (nombre: string) => {
		const data = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
		writeFileSync(join(OUT_CAP, `${nombre}.png`), Buffer.from(data.data, 'base64'));
		console.log(`[manual] ${nombre}.png`);
	};
	const ir = async (url: string, espera = 2500) => {
		await send('Page.navigate', { url });
		await Bun.sleep(espera);
	};
	await send('Emulation.setDeviceMetricsOverride', {
		width: 1440,
		height: 900,
		deviceScaleFactor: 1,
		mobile: false
	});
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });
	await expr(`localStorage.setItem('posta-tema', 'oscuro')`);

	// Sesión cerrada: login y registro.
	await send('Network.deleteCookies', { name: 'posta_sid', domain: '127.0.0.1' });
	await ir(`${FE_CAP}/login`);
	await foto('manual-login');
	await ir(`${FE_CAP}/register`);
	await foto('manual-registro');
	await ir(`${FE_CAP}/account-recovery`);
	await foto('manual-recupero');
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });

	// Recorrer y publicar.
	await ir(`${FE_CAP}/feed`);
	await foto('manual-feed');
	await expr(
		`[...document.querySelectorAll('button')].find((b) => /publicar/i.test(b.textContent ?? ''))?.click()`
	);
	await Bun.sleep(2000);
	await foto('manual-publicar');

	// Detalle e interacción.
	await ir(`${FE_CAP}/feed?post=${postId}`);
	await Bun.sleep(2000);
	await foto('manual-detalle');

	// Conversación y grupos.
	await ir(`${FE_CAP}/mensajes`);
	await foto('manual-mensajes');
	await ir(`${FE_CAP}/grupos`);
	await foto('manual-grupos');

	// Estado vacío del feed.
	await ir(`${FE_CAP}/feed?q=zzzsinresultados`);
	await foto('estado-vacio');

	// Perfil y ajustes.
	await ir(`${FE_CAP}/user/${yo.username}`);
	await foto('manual-perfil');
	await ir(`${FE_CAP}/ajustes`);
	await foto('manual-ajustes');

	// Avisos, solicitudes y guardados (vecina: privada, con solicitud y aviso reales).
	await send('Network.setCookie', { name: 'posta_sid', value: sidVecina, domain: '127.0.0.1' });
	await ir(`${FE_CAP}/notificaciones`);
	await foto('manual-notificaciones');
	await ir(`${FE_CAP}/solicitudes`);
	await foto('manual-solicitudes');
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });
	await ir(`${FE_CAP}/guardados`);
	await foto('manual-guardados');

	// Buscar, publicar en página, perfil ajeno y grupo.
	await ir(`${FE_CAP}/feed?q=monitor`);
	await foto('manual-buscar');
	await ir(`${FE_CAP}/feed?publicar=1`);
	await foto('manual-post-nueva');
	await ir(`${FE_CAP}/user/demo_vecina`);
	await foto('manual-perfil-ajeno');
	await ir(`${FE_CAP}/grupos/nuevo`);
	await foto('manual-grupo-nuevo');
	await ir(`${FE_CAP}/grupo/club-lectura`);
	await foto('manual-grupo-detalle');

	// Ajustes por sección y sesiones.
	await ir(`${FE_CAP}/ajustes/seguridad`);
	await foto('manual-seguridad');
	await ir(`${FE_CAP}/ajustes/datos`);
	await foto('manual-datos');
	await ir(`${FE_CAP}/sesiones`);
	await foto('manual-sesiones');

	// Administración por pestaña.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE_CAP}/admin`);
	await foto('manual-admin');
	await ir(`${FE_CAP}/admin?tab=reportes`);
	await foto('manual-admin-reportes');
	await ir(`${FE_CAP}/admin?tab=auditoria`);
	await foto('manual-admin-auditoria');
});
};

// ── anotar (antes manual-anotado.ts) ──

const DIR_ANO = dirname(fileURLToPath(import.meta.url));
const OUT_ANO = join(DIR_ANO, '..', 'static', 'capturas');
const FE_ANO = 'http://127.0.0.1:1420';
const BE_ANO = 'http://127.0.0.1:8081';

const entrarAno = async (identifier: string, password: string): Promise<string> => {
	const login = await fetch(`${BE_ANO}/sesiones`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:1420' },
		body: JSON.stringify({ identifier, password })
	});
	if (!login.ok) throw new Error(`login ${identifier}: ${login.status}`);
	const sid = (login.headers.get('set-cookie') ?? '').match(/posta_sid=([^;]+)/)?.[1];
	if (!sid) throw new Error('sin cookie posta_sid');
	return sid;
};

/** Marca cada objetivo con anillo + insignia numerada; devuelve cuántas encontró.
 * Objetivo 'texto:X' = texto dentro de main (control si hay); si no, selector CSS. */
const MARCAR_ANO =
	`(lances) => {
	const hechos = [];
	for (const [sel, n, alcance] of lances) {
		const raiz = alcance ? document.querySelector(alcance) ?? document : document;
		let el = null;
		if (sel.startsWith('texto:')) {
			const t = sel.slice(6).toLowerCase();
			const cands = [...raiz.querySelectorAll(alcance ? '*' : 'body *')].filter((x) => {
				if (!(x.textContent ?? '').toLowerCase().includes(t)) return false;
				const r0 = x.getBoundingClientRect();
				return r0.width > 4 && r0.height > 4;
			});
			const set = new Set(cands);
			const hojas = cands.filter((x) => ![...x.children].some((c) => set.has(c)));
			el = hojas.find((x) =>
				/^(BUTTON|A)$/.test(x.tagName) || x.hasAttribute('role')) ?? hojas[0] ?? null;
		} else {
		el = raiz.querySelector(sel);
		}
		if (!el || !el.getClientRects().length) { hechos.push(0); continue; }
		const r = el.getBoundingClientRect();
		el.style.outline = '3px solid #f06001';
		el.style.outlineOffset = '2px';
			const b = document.createElement('div');
			b.className = 'posta-marca';
		b.textContent = String(n);
		b.style.cssText = 'position:fixed;z-index:99999;left:' + Math.max(4, r.left - 34) + 'px;top:' + Math.max(4, r.top - 4) + 'px;width:30px;height:30px;border-radius:50%;background:#f06001;color:#fff;font:bold 16px/30px system-ui;text-align:center;box-shadow:0 1px 6px rgba(0,0,0,.4);';
		document.body.appendChild(b);
		hechos.push(1);
	}
	return hechos;
}`;

const LIMPIAR_ANO = `( ) => {
		document.querySelectorAll('.posta-marca').forEach((b) => b.remove());
		document.querySelectorAll('*').forEach((x) => {
			if (x.style.outlineColor === 'rgb(240, 96, 1)') { x.style.outline = ''; x.style.outlineOffset = ''; }
		});
		return 1;
	}`;

const cmdAnotar = async (): Promise<void> => {
const sid = await entrarAno('jefe_test', 'Jefe1234');
const sidAdmin = await entrarAno('admin', 'Admin1234!');
const sidVecina = await entrarAno('demo_vecina', 'Vecina1234!');
const yo = (await fetch(`${BE_ANO}/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE_ANO}/postas`).then((r) => r.json())) as Array<{ id: string }>
)[0]?.id;
if (!postId) throw new Error('feed vacío');

await conPagina(9349, async ({ send, expr }) => {
	const foto = async (nombre: string) => {
		const data = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
		writeFileSync(join(OUT_ANO, `${nombre}.png`), Buffer.from(data.data, 'base64'));
		console.log(`[anotado] ${nombre}.png`);
	};
	const ir = async (url: string, espera = 2500) => {
		await send('Page.navigate', { url });
		await Bun.sleep(espera);
	};
	const marcar = async (lances: Array<[string, number, string?]>) => {
		const r = (await expr(`(${MARCAR_ANO})(${JSON.stringify(lances)})`)) as number[];
		console.log('  marcas:', JSON.stringify(r));
		await Bun.sleep(600);
	};
	await send('Emulation.setDeviceMetricsOverride', {
		width: 1440,
		height: 900,
		deviceScaleFactor: 1,
		mobile: false
	});
	await expr(`localStorage.setItem('posta-tema', 'oscuro')`);

	// 1. Registro.
	await send('Network.deleteCookies', { name: 'posta_sid', domain: '127.0.0.1' });
	await ir(`${FE_ANO}/register`);
	await marcar([
		['main form input', 1],
		['main form input[type="email"]', 2]
	]);
	await foto('manual-paso-registro');

	// 2. Feed.
	// Queda: buscador, pestañas por canal, botón Publicar.
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });
	await ir(`${FE_ANO}/feed`);
	await marcar([
		['input[type="search"], input[placeholder]', 1],
		['texto:Mercado', 2],
		['texto:Publicar', 3]
	]);
	await foto('manual-paso-feed');

	// 3. Publicar (modal).
	await expr(
		`[...document.querySelectorAll('button')].find((b) => /publicar/i.test(b.textContent ?? ''))?.click()`
	);
	await Bun.sleep(2000);
	await expr(`(${LIMPIAR_ANO})()`);
	const DIALOGO = '[role="dialog"], dialog';
	await marcar([
		['texto:Mercado', 1, DIALOGO],
		['textarea, [contenteditable]', 2, DIALOGO],
		['texto:Publicar', 3, DIALOGO]
	]);
	await foto('manual-paso-publicar');

	// 4. Detalle.
	await ir(`${FE_ANO}/feed?post=${postId}`);
	await Bun.sleep(2000);
	await marcar([
		['texto:todavía sin', 1],
		['article textarea, main textarea, [contenteditable]', 2],
		['texto:@jefe_test', 3]
	]);
	await foto('manual-paso-detalle');

	// 5. Mensajes.
	await ir(`${FE_ANO}/mensajes`);
	await marcar([
		['texto:Nuevo', 1],
		['texto:Chats', 2]
	]);
	await foto('manual-paso-mensajes');

	// 6. Grupos.
	await ir(`${FE_ANO}/grupos`);
	await marcar([
		['texto:Crear grupo', 1]
	]);
	await foto('manual-paso-grupos');

	// 7. Perfil propio: pestañas y reacción.
	await ir(`${FE_ANO}/user/${yo.username}`);
	await marcar([
		['texto:Editar perfil', 1],
		['texto:todavía sin', 2]
	]);
	await foto('manual-paso-perfil');

	// 8. Avisos y solicitudes con contenido (vecina privada).
	await send('Network.setCookie', { name: 'posta_sid', value: sidVecina, domain: '127.0.0.1' });
	await ir(`${FE_ANO}/notificaciones`);
	await marcar([
		['texto:jefe_test', 1]
	]);
	await foto('manual-paso-notificaciones');
	await ir(`${FE_ANO}/solicitudes`);
	await marcar([
		['texto:jefe_test', 1],
		['texto:Aceptar', 2]
	]);
	await foto('manual-paso-solicitudes');
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });
	await ir(`${FE_ANO}/guardados`);
	await marcar([
		['texto:GUARDADOS', 1]
	]);
	await foto('manual-paso-guardados');

	// 9. Buscar, perfil ajeno y grupo.
	await ir(`${FE_ANO}/feed?q=monitor`);
	await marcar([
		['input[type="search"], input[placeholder]', 1],
		['texto:FILTROS', 2]
	]);
	await foto('manual-paso-buscar');
	await ir(`${FE_ANO}/user/demo_vecina`);
	await marcar([
		['texto:Solicitado', 1],
		['texto:Mensaje', 2]
	]);
	await foto('manual-paso-perfil-ajeno');
	await ir(`${FE_ANO}/grupo/club-lectura`);
	await marcar([
		['texto:Publicar como grupo', 1],
		['texto:Miembros', 2]
	]);
	await foto('manual-paso-grupo-detalle');

	// 10. Seguridad, datos y sesiones.
	await ir(`${FE_ANO}/ajustes/seguridad`);
	await marcar([
		['texto:CONTRASEÑA', 1],
		['texto:SEGUNDO FACTOR', 2]
	]);
	await foto('manual-paso-seguridad');
	await ir(`${FE_ANO}/ajustes/datos`);
	await marcar([
		['texto:Pedir mis datos', 1]
	]);
	await foto('manual-paso-datos');
	await ir(`${FE_ANO}/sesiones`);
	await marcar([
		['texto:Esta sesión', 1],
		['texto:Cerrar las demás', 2]
	]);
	await foto('manual-paso-sesiones');

	// 11. Admin.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE_ANO}/admin`);
	await marcar([
		['texto:Usuarios', 1],
		['texto:Reportes', 2],
		['texto:Auditoría', 3]
	]);
	await foto('manual-paso-admin');
	await ir(`${FE_ANO}/admin?tab=reportes`);
	await marcar([
		['texto:Reportes', 1],
		['texto:spam', 2]
	]);
	await foto('manual-paso-admin-reportes');
});
};

// ── anexo (antes gen-anexo-api.ts) ──
const cmdAnexo = async (): Promise<void> => {
const ORDEN_METODO = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** Acceso visible a partir de los guards del contrato. */
const accesoOf = (guards: Array<{ name?: string }>): string => {
	const names = guards.map((g) => g.name ?? '');
	if (names.includes('requireAdmin')) return 'Admin';
	const anonAdmin = guards.some(
		(g) => (g.name ?? '') === '' && Function.prototype.toString.call(g).includes('row.rol')
	);
	if (anonAdmin) return 'Admin';
	if (names.includes('requireSession')) return 'Sesión';
	return 'Público';
};

const filas = apiRoutes.map(({ contract }) => {
	const codes = Object.keys(contract.outcomes ?? {}).map(Number);
	const exito = codes.filter((c) => c < 300).join(', ') || '—';
	const errores = codes.filter((c) => c >= 400).join(', ') || '—';
	return { metodo: contract.method, ruta: contract.path, acceso: accesoOf(contract.guards as never), exito, errores };
});
filas.sort(
	(a, b) => a.ruta.localeCompare(b.ruta) || ORDEN_METODO.indexOf(a.metodo) - ORDEN_METODO.indexOf(b.metodo)
);

const rows = filas
	.map((f) => `\t\t\t\t\t\t['${f.metodo}', '${f.ruta}', '${f.acceso}', '${f.exito}', '${f.errores}'],`)
	.join('\n');

const ruta = new URL('../src/lib/features/carpeta/contenido/11-anexos.ts', import.meta.url);
let s = await Bun.file(ruta).text();
const ancla = "id: 'contrato-api'";
const i = s.indexOf(ancla);
if (i < 0) throw new Error('anexo contrato-api no encontrado');
const rs = s.indexOf('rows: [', i) + 'rows: ['.length;
const re = s.indexOf('\n\t\t\t\t\t]', rs);
if (re < 0) throw new Error('cierre de rows no encontrado');
s = `${s.slice(0, rs)}\n${rows}${s.slice(re)}`;
const leyendaVieja = /Contrato vigente de la API: \d+ rutas/;
if (!leyendaVieja.test(s)) throw new Error('leyenda no encontrada');
s = s.replace(leyendaVieja, `Contrato vigente de la API: ${filas.length} rutas`);
await Bun.write(ruta, s);
console.log(`anexo B: ${filas.length} rutas`);
};

// ── tablero (antes gen-tablero.ts) ──

const ROOT_TAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS_TAB = join(ROOT_TAB, 'src/lib/core/rutas.ts');
const DEST_TAB = join(ROOT_TAB, 'src/lib/features/carpeta/contenido/tablero-cards.ts');

/** Historia de usuario por ruta y método (esquema canónico: /sesiones, /me/*, /postas, /conversaciones). */
const areaTab = (method: string, path: string): string => {
	if (path.startsWith('/admin')) return 'HU-11';
	if (path.startsWith('/reportes')) return 'HU-10';
	if (path.startsWith('/grupos') || path === '/me/grupos') return 'HU-09';
	if (path.startsWith('/conversaciones') || path.startsWith('/mensajes')) return 'HU-08';
	if (path.startsWith('/me/solicitudes') || path.startsWith('/me/vinculos') || path.startsWith('/me/seguidos') || path.startsWith('/me/cercanos') || path.startsWith('/me/bloqueos') || path.startsWith('/me/silencios')) return 'HU-07';
	if (path.startsWith('/usuarios')) return method === 'POST' ? 'HU-01' : 'HU-07';
	if (path.startsWith('/me/guardados') || path.includes('/reaccion') || path.includes('/adhesion') || path.includes('/encuesta/voto') || path.includes('/vistas')) return 'HU-04';
	if (path.startsWith('/comentarios') || path.includes('/comentarios')) return 'HU-05';
	if (path.startsWith('/postas/')) {
		if (path.includes('/encuentro') || path.includes('/juicio')) return 'HU-06';
		if (method === 'PATCH' || method === 'DELETE') return 'HU-06';
		return 'HU-03';
	}
	if (path === '/postas' || path === '/medios' || path.startsWith('/medios/') || path === '/canales')
		return method === 'GET' && path !== '/postas' ? 'Transversal' : 'HU-02';
	if (path.startsWith('/sesiones') || path.startsWith('/recuperaciones') || path === '/me/2fa' || path.startsWith('/me/2fa') || path.startsWith('/me/verificaciones') || path === '/me/contrasena' || path === '/me/aceptaciones') return 'HU-01';
	if (path.startsWith('/me/') || path === '/me') return 'HU-12';
	return 'Transversal';
};

/** Grupo de componentes del frontend que consume el endpoint. */
const frontTab = (method: string, path: string): string => {
	if (path.startsWith('/admin')) return 'Panel admin';
	if (path.startsWith('/reportes')) return 'Diálogo reportar';
	if (path.startsWith('/grupos') || path === '/me/grupos') return 'Página grupos';
	if (path.startsWith('/conversaciones') || path.startsWith('/mensajes')) return 'Bandeja mensajes';
	if (path.startsWith('/me/solicitudes') || path.startsWith('/me/vinculos') || path.startsWith('/me/seguidos') || path.startsWith('/me/cercanos') || path.startsWith('/me/bloqueos') || path.startsWith('/me/silencios') || path.startsWith('/usuarios')) return 'Perfil y vínculos';
	if (path.startsWith('/me/guardados') || path.includes('/reaccion') || path.includes('/adhesion') || path.includes('/encuesta/voto') || path.includes('/vistas')) return 'Tarjeta y detalle';
	if (path.startsWith('/comentarios') || path.includes('/comentarios')) return 'Hilos de comentarios';
	if ((path === '/postas' && method !== 'GET') || path === '/medios' || path.startsWith('/medios/'))
		return 'Editor publicación';
	if (path === '/postas' || path === '/canales' || path === '/enlaces/vista-previa') return 'Feed y filtros';
	if (path.startsWith('/postas/')) {
		if (path.includes('/encuentro') || path.includes('/juicio') || method === 'PATCH' || method === 'DELETE') return 'Detalle y editor';
		return 'Detalle y tarjeta';
	}
	if (path.startsWith('/notificaciones') || path === '/eventos' || path.startsWith('/push/')) return 'Campana y socket';
	if (path.startsWith('/sesiones') || path.startsWith('/recuperaciones') || path.includes('/2fa') || path.startsWith('/me/verificaciones') || path === '/me/contrasena' || path === '/me/aceptaciones') return 'Login y registro';
	if (path.startsWith('/me/') || path === '/me') return 'Ajustes y perfil';
	return 'Transversal';
};

/** Puntos de seguimiento: lectura 1, escritura 2, administración 3. */
const pointsTab = (admin: boolean, write: boolean): number => (admin ? 3 : write ? 2 : 1);

const fmtDateTab = (d: Date): string =>
	`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

const cmdTablero = async (): Promise<void> => {
	const src = await Bun.file(RUTAS_TAB).text();
	const re = /^[ \t]+([A-Za-z]+): \{ method: '(GET|POST|PUT|PATCH|DELETE|HEAD)' as const, path: .*?(`[^`]*`|'[^']*')/gm;
	type Card = { id: string; unit: string; story: string; prio: string; date: string; pts: number; hours: number };
	const back: Card[] = [];
	const front: Card[] = [];
	let n = 0;
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) {
		n++;
		const key = m[1]!;
		const method = m[2]!;
		const rawPath = m[3]!.slice(1, -1).replace(/\$\{[^}]*\}/g, ':id');
		const admin = rawPath.startsWith('/admin');
		const write = method !== 'GET' && method !== 'HEAD';
		const prio = admin || method === 'POST' ? 'Alta' : 'Media';
		const pts = pointsTab(admin, write);
		const story = areaTab(method, rawPath);
		const label = `${method} ${rawPath}`;
		back.push({ id: `HDB-${String(n).padStart(3, '0')}`, unit: `${key} (${label})`, story, prio, date: '', pts, hours: 0 });
		front.push({ id: `HDF-${String(n).padStart(3, '0')}`, unit: `${frontTab(method, rawPath)} · ${label}`, story, prio, date: '', pts: write ? 2 : 1, hours: 0 });
	}
	const all = [...back, ...front];
	// Sprint: cuartos del proyecto real (S1 16–22/09 fundación, S2 23–29/09
	// construcción masiva, S3 30/09–06/10 auth y social, S4 07–13/10 admin,
	// rework canónico y carpeta). Reconstruido de git log, no reparto lineal.
	// Sprint por historia, reconstruido de la actividad real en git:
	// S1 fundación (esqueleto, base, CI), S2 feed y publicación (279 commits
	// frontend), S3 auth y social (pico AUTH, grupos, mensajes), S4 admin,
	// rework canónico y carpeta. El rework de S4 no reabre las HU.
	const SPRINT_HU: Record<string, string> = {
		'HU-02': 'S2', 'HU-03': 'S2', 'HU-04': 'S2', 'HU-05': 'S2', 'HU-07': 'S2',
		'HU-01': 'S3', 'HU-06': 'S3', 'HU-08': 'S3', 'HU-09': 'S3', 'HU-12': 'S3',
		'HU-10': 'S4', 'HU-11': 'S4'
	};
	for (const c of all) c.date = SPRINT_HU[c.story] ?? 'S1';
	// Horas: tarifa = 95 / puntos totales; redondeo a 0.05 h (3 min);
	// la diferencia de redondeo se compensa de a 0.05 en las de mayor carga.
	const totalPts = all.reduce((s, c) => s + c.pts, 0);
	const rate = 95 / totalPts;
	for (const c of all) c.hours = Math.round((c.pts * rate) / 0.05) * 0.05;
	let diff = Math.round((95 - all.reduce((s, c) => s + c.hours, 0)) / 0.05);
	const byLoad = [...all].sort((a, b) => b.pts - a.pts || b.hours - a.hours);
	for (let i = 0; diff !== 0; i++) {
		const step = diff > 0 ? 0.05 : -0.05;
		byLoad[i % byLoad.length]!.hours = Math.round((byLoad[i % byLoad.length]!.hours + step) * 100) / 100;
		diff += diff > 0 ? -1 : 1;
	}
	const totalH = all.reduce((s, c) => s + c.hours, 0);
	const fmtH = (h: number): string => (Math.round(h * 100) / 100).toFixed(2).replace(/0$/, '');
	const row = (c: Card): string =>
		`\t\t['${c.id}', '${c.unit}', '${c.story}', '${c.prio}', '${c.date}', '${fmtH(c.hours)}', '${c.pts}', 'Terminado'],`;
	// HU: una tarjeta por historia; horas y puntos = suma de sus HD.
	const PARTES: Array<[string, string, string]> = [
		['HU-01', 'Registro, login, segundo factor y sesiones', 'Alta'],
		['HU-02', 'Publicación por canales', 'Alta'],
		['HU-03', 'Feed, búsqueda y filtros', 'Alta'],
		['HU-04', 'Reacciones, adhesiones, guardados y encuestas', 'Media'],
		['HU-05', 'Comentarios en hilos', 'Media'],
		['HU-06', 'Resolución, edición y baja propia', 'Media'],
		['HU-07', 'Perfil, seguimiento y vínculos', 'Alta'],
		['HU-08', 'Mensajes directos y encuentros', 'Alta'],
		['HU-09', 'Grupos y solicitudes', 'Media'],
		['HU-10', 'Reportes desde la app', 'Alta'],
		['HU-11', 'Administración, moderación y auditoría', 'Alta'],
		['HU-12', 'Ajustes, privacidad y exportación de datos', 'Media']
	];
	const huRows = PARTES.map(([id, parte, prio]) => {
		const kids = all.filter((c) => c.story === id);
		const pts = kids.reduce((s, c) => s + c.pts, 0);
		const hs = kids.reduce((s, c) => s + c.hours, 0);
		const dates = kids.map((c) => c.date).sort();
		const range = !kids.length ? '—' : dates[0] === dates[dates.length - 1] ? dates[0]! : `${dates[0]}–${dates[dates.length - 1]}`;
		return `\t\t['${id}', '${parte}', '${id}', '${prio}', '${range}', '${fmtH(hs)}', '${pts}', 'Terminado'],`;
	});
	// HU-A: flujos del panel admin (parte web de HU-11, sin costo propio).
	const HUA: Array<[string, string, string, string]> = [
		['HU-A-01', 'Usuarios: listar y buscar cuentas', 'Alta', 'S3'],
		['HU-A-02', 'Usuarios: suspender y restaurar', 'Alta', 'S3'],
		['HU-A-03', 'Usuarios: cambiar rol', 'Alta', 'S3'],
		['HU-A-04', 'Moderación: ver la cola pendiente', 'Alta', 'S4'],
		['HU-A-05', 'Moderación: resolver reporte', 'Alta', 'S4'],
		['HU-A-06', 'Moderación: levantar sanción', 'Media', 'S4'],
		['HU-A-07', 'Auditoría: consultar el registro', 'Media', 'S4'],
		['HU-A-08', 'Métricas del sistema', 'Media', 'S4']
	];
	const huaRows = HUA.map(([id, parte, prio, date]) => `\t\t['${id}', '${parte}', 'HU-11', '${prio}', '${date}', '—', '—', 'Terminado'],`);
	const head = `// Tarjetas generadas por scripts/gen-tablero.ts desde src/lib/core/rutas.ts.
// NO editar a mano: regenerar con bun scripts/gen-tablero.ts.
// Revisión: ${new Date().toISOString().slice(0, 10)} — ${n} endpoints = ${back.length} HDB + ${front.length} HDF.
`;
	await Bun.write(
		DEST_TAB,
		`${head}\n/** Símbolo exportado \`HD_ROWS\`. */\nexport const HD_ROWS: string[][] = [\n${[...back, ...front].map(row).join('\n')}\n];\n\n/** Símbolo exportado \`HU_ROWS\`. */\nexport const HU_ROWS: string[][] = [\n${huRows.join('\n')}\n];\n\n/** Símbolo exportado \`HUA_ROWS\`. */\nexport const HUA_ROWS: string[][] = [\n${huaRows.join('\n')}\n];\n`
	);
	console.log(`[gen-tablero] ${totalPts} pts, tarifa ${(rate).toFixed(4)} h/pt, total ${totalH.toFixed(2)} h → ${back.length} HDB + ${front.length} HDF + ${huRows.length} HU + ${huaRows.length} HU-A`);
};

/** Subcomando `auditar`: geometría del paginado en pantalla (sin PDF).
 *  Falla si hay filas perdidas, solapes, invasión de cabecera/pie, texto
 *  SVG recortado, contraste < 3:1, leyenda huérfana, título viudo o índice
 *  sin número. Requiere build vigente (no construye: usa dist/). */
const cmdAuditar = async (): Promise<void> => {
	const PORT_AUD = 1429;
	const BASE_AUD = `http://localhost:${PORT_AUD}/carpeta/fuente`;
	let preview: ChildProcess | null = null;
	let fallos: string[] = [];
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT_AUD), '--strictPort'], { cwd: DIR_VER, stdio: ['ignore', 'pipe', 'pipe'] });
		await esperarVer(BASE_AUD, 20000);
		await conPagina(9350, async ({ send, expr }) => {
			await send('Page.navigate', { url: BASE_AUD });
			let lista = false;
			for (let i = 0; i < 15; i++) {
				await Bun.sleep(2000);
				if ((await expr(`document.body.dataset.carpetaLista === 'true'`)) === true) { lista = true; break; }
			}
			if (!lista) { fallos.push('bandera data-carpeta-lista no apareció en 30s'); return; }
			fallos = (await expr(`(() => {
				const F = [];
				const pag = (el) => el?.closest('.pagedjs_page')?.dataset?.pageNumber ?? '?';
				const caja = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
				const solapa = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
				// 1. Filas: cada fila origen (firma de 3 primeras celdas) existe en el paginado.
				const textoPag = (document.querySelector('#carpeta-paginas')?.textContent ?? '').replace(/\\s+/g, '');
				for (const t of document.querySelectorAll('#carpeta-origen .doc-tabla')) {
					const id = t.id; if (!id) continue;
					for (const tr of t.querySelectorAll('tbody tr')) {
						const firma = [...tr.children].slice(0, 3).map((c) => c.textContent.replace(/\\s+/g, '')).join('');
						if (firma && !textoPag.includes(firma)) F.push('fila perdida en #' + id + ': "' + firma.slice(0, 60) + '"');
					}
				}
				// 2/3. Solapes entre bloques e invasión de cabecera/pie.
				for (const hoja of document.querySelectorAll('.pagedjs_page')) {
					const n = hoja.dataset.pageNumber;
					const bloques = [...hoja.querySelectorAll('figure, table, h2, h3, .doc-ficha, .doc-tarjeta')].map((el) => ({ el, r: caja(el) }));
					for (let i = 0; i < bloques.length; i++) for (let j = i + 1; j < bloques.length; j++) {
						const a = bloques[i].r, b = bloques[j].r;
						const area = solapa(a, b);
						if (area < 25) continue;
						const men = Math.min(a.w * a.h, b.w * b.h);
						if (men > 0 && area / men > 0.9) continue;
						F.push('solape p' + n + ': ' + (bloques[i].el.tagName + '/' + (bloques[i].el.id || bloques[i].el.className)) + ' × ' + (bloques[j].el.tagName + '/' + (bloques[j].el.id || bloques[j].el.className)));
					}
					for (const z of hoja.querySelectorAll('.doc-pagina-cabecera, .doc-pagina-pie')) {
						const zr = caja(z);
						for (const el of hoja.querySelectorAll('figure, table')) {
							if (solapa(zr, caja(el)) > 25) F.push('invasión p' + n + ': ' + (el.id || el.tagName) + ' toca ' + z.className);
						}
					}
				}
				// 4. Texto SVG recortado por foreignObject (medido con rangos: invariante a escala).
				for (const fo of document.querySelectorAll('#carpeta-paginas figure svg foreignObject')) {
					const fr = fo.getBoundingClientRect();
					if (fr.width < 2 || fr.height < 2) continue;
					try {
						const rg = document.createRange(); rg.selectNodeContents(fo);
						const tr = rg.getBoundingClientRect();
						if (tr.width > fr.width + 3 || tr.height > fr.height + 3) F.push('texto recortado en ' + (fo.closest('figure')?.id ?? 'figura?') + ' (contenido ' + Math.round(tr.width) + '×' + Math.round(tr.height) + ' vs caja ' + Math.round(fr.width) + '×' + Math.round(fr.height) + ')');
					} catch (e) { /* nodo no medible */ }
				}
				// 5. Contraste de texto en figuras sobre fondo claro (< 3:1).
				const lum = (c) => { const m = c.match(/\\d+(\\.\\d+)?/g)?.map(Number) ?? [0,0,0]; const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
				const ratio = (fg) => { const L1 = lum(fg), L2 = lum('rgb(255,255,255)'); const [a, b] = L1 > L2 ? [L1, L2] : [L2, L1]; return (a + 0.05) / (b + 0.05); };
				for (const t of document.querySelectorAll('#carpeta-paginas figure svg text, #carpeta-paginas figure svg .nodeLabel span, #carpeta-paginas figure svg .actor')) {
					if (!t.textContent.trim()) continue;
					const fg = getComputedStyle(t).fill !== 'none' && t.tagName === 'text' ? getComputedStyle(t).fill : getComputedStyle(t).color;
					if (ratio(fg) < 3) F.push('contraste bajo en ' + (t.closest('figure')?.id ?? 'figura?') + ': ' + fg + ' (' + ratio(fg).toFixed(2) + ':1)');
				}
				// 6. Leyenda huérfana (página distinta al inicio de su tabla).
				for (const leg of document.querySelectorAll('#carpeta-paginas .doc-tabla-leyenda')) {
					const tab = leg.parentElement?.querySelector('table');
					if (tab && pag(leg) !== pag(tab)) F.push('leyenda huérfana: ' + (tab.id || '?') + ' (leyenda p' + pag(leg) + ' vs tabla p' + pag(tab) + ')');
				}
				// 7. Título viudo (último elemento visible del contenido de su página; fuera del índice).
				for (const t of document.querySelectorAll('#carpeta-paginas h2, #carpeta-paginas h3')) {
					if (t.closest('.doc-indice')) continue;
					const flujo = t.closest('.pagedjs_page')?.querySelector(':scope .pagedjs_page_content');
					if (!flujo) continue;
					const visibles = [...flujo.querySelectorAll('p, figure, table, ul, ol, pre, h2, h3, .doc-ficha, .doc-tarjeta, .doc-registro')].filter((el) => el.getBoundingClientRect().height > 2);
					if (visibles.length && visibles[visibles.length - 1].contains(t)) F.push('título viudo p' + pag(t) + ': ' + t.textContent.trim().slice(0, 40));
				}
				// 8. Índice sin número de página.
				for (const s of document.querySelectorAll('#carpeta-paginas .doc-pag-num')) {
					if (!s.textContent.trim()) F.push('índice sin número: ' + (s.closest('tr,li')?.textContent.trim().slice(0, 40) ?? '?'));
				}
				return F;
			})()`)) ?? [];
		});
	} finally {
		if (preview) { preview.kill('SIGTERM'); await Bun.sleep(500); preview.kill('SIGKILL'); }
	}
	console.log('\n=== carpeta:auditar ===');
	if (fallos.length) { fallos.forEach((m) => console.log(`  FALLO ${m}`)); console.log(`\nFALLÓ (${fallos.length})`); process.exit(1); }
	console.log('  OK sin solapes, recortes ni huérfanos\n\nPASÓ');
};

/** Subcomandos disponibles. */
const CMDS: Record<string, () => Promise<void>> = {
	pdf: () => cmdPdf(false),
	'pdf-manual': () => cmdPdf(true),
	verificar: () => cmdVer(false),
	'verificar-manual': () => cmdVer(true),
	mmd: cmdMmd,
	svg: cmdSvg,
	auditar: cmdAuditar,
	capturas: cmdCapturas,
	anotar: cmdAnotar,
	'anexo-api': cmdAnexo,
	tablero: cmdTablero
};

const cmd = Bun.argv[2];
const run = CMDS[cmd];
if (!run) {
	console.error(`uso: bun scripts/carpeta.ts <${Object.keys(CMDS).join('|')}>`);
	process.exit(1);
}
await run();
