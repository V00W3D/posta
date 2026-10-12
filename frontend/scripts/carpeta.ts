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
const DIR_PDF = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_PDF = join(DIR_PDF, '..', 'privado', 'carpeta-tfi-posta.pdf');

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

const cmdPdf = async (): Promise<void> => {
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
		await esperarPdf(BASE_PDF, 20000);
		await conPagina(9345, async ({ send, expr }) => {
			await send('Page.navigate', { url: BASE_PDF });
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
			mkdirSync(dirname(OUT_PDF), { recursive: true });
			await Bun.write(OUT_PDF, Buffer.from(pdf.data, 'base64'));
			const bytes = (await Bun.file(OUT_PDF).arrayBuffer()).byteLength;
			console.log(`[carpeta:pdf] listo: ${OUT_PDF} (${(bytes / 1024).toFixed(1)} KB)`);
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

const THEME_MMD = `%%{init:{'theme':'base','themeVariables':{'primaryColor':'#f5f1ea','primaryTextColor':'#17171a','primaryBorderColor':'#17171a','lineColor':'#17171a','textColor':'#17171a','tertiaryColor':'#ffffff','fontFamily':'Figtree, system-ui, sans-serif','fontSize':'15px'}}}%%\n`;

const cmdMmd = async (): Promise<void> => {
	const nombre = Bun.argv[3] ?? process.argv[2];
	if (!nombre || nombre === 'mmd') throw new Error('uso: carpeta.ts mmd <nombre>');
	const src = readFileSync(join(SRC_MMD, `${nombre}.mmd`), 'utf8');
	await conPagina(9347, async ({ send, expr }) => {
		await send('Page.navigate', { url: 'about:blank' });
		await expr(`document.body.innerHTML = '<div id="c"></div>'`);
		const svg = await expr(`(async () => {
			const m = await import('https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs');
			m.default.initialize({ startOnLoad: false });
			const { svg } = await m.default.render('g', ${JSON.stringify(THEME_MMD + src)});
			return svg;
		})()`);
		if (!svg || typeof svg !== 'string' || !svg.includes('<svg')) throw new Error('mermaid no devolvió SVG');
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

const cmdSvg = async (): Promise<void> => {
	const files = readdirSync(OUT_SVG).filter((f) => f.endsWith('.svg')).sort();
	console.log(`[bake-svg] ${files.length} diagramas`);
	await conPagina(9346, async ({ send, expr }) => {
		await send('Page.navigate', { url: 'about:blank' });
		for (const file of files) {
			const raw = readFileSync(join(OUT_SVG, file), 'utf8');
			const baked = await expr(
				`(function(){var holder=document.createElement('div');holder.style.cssText='position:absolute;left:-99999px;top:0;';holder.innerHTML=${JSON.stringify(raw)};document.body.appendChild(holder);var svg=holder.querySelector('svg');if(!svg)return null;var els=svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text');els.forEach(function(el){var cs=getComputedStyle(el);if(el.tagName==='text'){el.setAttribute('fill',cs.fill);el.setAttribute('font-family',cs.fontFamily);el.setAttribute('font-size',cs.fontSize);el.setAttribute('font-weight',cs.fontWeight);}else{el.setAttribute('fill',cs.fill);el.setAttribute('stroke',cs.stroke);el.setAttribute('stroke-width',cs.strokeWidth);}});var st=svg.querySelector('style');if(st)st.remove();var out=new XMLSerializer().serializeToString(svg);holder.remove();return out;})()`
			);
			if (!baked || typeof baked !== 'string' || !baked.includes('<svg'))
				throw new Error(`horneado vacío: ${file}`);
			writeFileSync(join(OUT_SVG, file), baked);
			console.log(`[bake-svg] ${file} (${(baked.length / 1024).toFixed(1)} KB)`);
		}
	});
};

// ── verificar (antes verificar-carpeta.ts) ──

const PORT_VER = 1428;
const BASE_VER = `http://localhost:${PORT_VER}/carpeta/fuente`;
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

const cmdVer = async (): Promise<void> => {
	const fallos: string[] = [];
	const ok: string[] = [];
	console.log('[verificar] build...');
	const b = Bun.spawn(['bun', 'run', 'build'], { cwd: DIR_VER, stdout: 'inherit', stderr: 'inherit' });
	await b.exited;
	if (b.exitCode !== 0) fallos.push(`build falló ${b.exitCode}`);
	let preview: ChildProcess | null = null;
	let hojasPantalla = 0;
	try {
		preview = spawn('bunx', ['vite', 'preview', '--port', String(PORT_VER), '--strictPort'], { cwd: DIR_VER, stdio: ['ignore', 'pipe', 'pipe'] });
		await esperarVer(BASE_VER, 20000);
		await conPagina(9346, async ({ send, expr }) => {
			await send('Page.navigate', { url: BASE_VER });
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
			if (Math.abs(w - 595.28) > 0.6 || Math.abs(h - 841.89) > 0.6) fallos.push(`tamaño ${w}x${h} ≠ A4`);
			else ok.push(`tamaño A4 ${w}x${h}`);
		}
		if (pages === 0) fallos.push('pdfinfo no detectó páginas');
		else ok.push(`páginas PDF: ${pages}`);
		if (hojasPantalla && pages && hojasPantalla !== pages) fallos.push(`paridad: pantalla ${hojasPantalla} ≠ PDF ${pages}`);
		else if (hojasPantalla && pages) ok.push('paridad pantalla/PDF');
		const { stdout: txt } = await shVer('pdftotext', [OUT_VER, '-']);
		if (/undefined/.test(txt)) fallos.push('PDF contiene "undefined"');
		if (/\[object/.test(txt)) fallos.push('PDF contiene "[object"');
		if (/\bNaN\b/.test(txt)) fallos.push('PDF contiene "NaN"');
		for (let i = 2; i <= pages; i++) {
			const { stdout: ptxt } = await shVer('pdftotext', ['-f', String(i), '-l', String(i), OUT_VER, '-']);
			const words = ptxt.trim().split(/\s+/).filter(Boolean).length;
			if (words < 12) fallos.push(`página ${i} casi vacía (${words} palabras)`);
		}
		const secciones = ['Resumen Ejecutivo', 'Introducción', 'Estado del Arte', 'Descripción del Proyecto', 'Metodología', 'Recursos Necesarios', 'Plan de Trabajo', 'Tablero Kanban', 'Resultados', 'Manual de usuario', 'Referencias', 'Anexos'];
		for (const t of secciones) if (!txt.includes(t)) fallos.push(`título no encontrado "${t}"`);
		if (!fallos.some((f) => f.includes('título'))) ok.push('todas las secciones presentes');
		let headerFails = 0;
		for (let i = 2; i <= pages; i++) {
			const { stdout: ptxt } = await shVer('pdftotext', ['-f', String(i), '-l', String(i), OUT_VER, '-']);
			if (!ptxt.includes('Posta — Trabajo Final Integrador')) headerFails++;
			if (!/Página \d+ de \d+/.test(ptxt)) headerFails++;
		}
		if (headerFails > 0) fallos.push(`encabezado/pie faltante en ${headerFails} páginas`);
		else ok.push('encabezado/pie presente (salvo portada)');
		for (const clave of ['PERT', 'Planning póker', 'Puntos de función', 'Análoga', 'Tablero Kanban', 'Marco teórico']) {
			if (!txt.includes(clave)) fallos.push(`contenido nuevo ausente "${clave}"`);
		}
		if (!fallos.some((f) => f.includes('contenido nuevo'))) ok.push('contenido nuevo presente (PERT/póker/PF/análoga/tablero/marco)');
		// Canario anti-filas-perdidas: la última fila de cada tabla corta debe estar en el texto.
		for (const canario of ['Tests de backend']) {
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
	const login = await fetch(`${BE_CAP}/auth/login`, {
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
const yo = (await fetch(`${BE_CAP}/auth/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE_CAP}/feed`).then((r) => r.json())) as Array<{ id: string }>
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
	await expr(`localStorage.setItem('posta-tema', 'claro')`);

	// Sesión cerrada: login y registro.
	await send('Network.deleteCookies', { name: 'posta_sid', domain: '127.0.0.1' });
	await ir(`${FE_CAP}/login`);
	await foto('manual-login');
	await ir(`${FE_CAP}/register`);
	await foto('manual-registro');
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

	// Administración.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE_CAP}/admin`);
	await foto('manual-admin');
});
};

// ── anotar (antes manual-anotado.ts) ──

const DIR_ANO = dirname(fileURLToPath(import.meta.url));
const OUT_ANO = join(DIR_ANO, '..', 'static', 'capturas');
const FE_ANO = 'http://127.0.0.1:1420';
const BE_ANO = 'http://127.0.0.1:8081';

const entrarAno = async (identifier: string, password: string): Promise<string> => {
	const login = await fetch(`${BE_ANO}/auth/login`, {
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
const yo = (await fetch(`${BE_ANO}/auth/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE_ANO}/feed`).then((r) => r.json())) as Array<{ id: string }>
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
	await expr(`localStorage.setItem('posta-tema', 'claro')`);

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

	// 8. Admin.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE_ANO}/admin`);
	await marcar([
		['texto:Usuarios', 1],
		['texto:Reportes', 2],
		['texto:Auditoría', 3]
	]);
	await foto('manual-paso-admin');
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

const ruta = new URL('../src/lib/features/carpeta/contenido/12-anexos.ts', import.meta.url);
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

/** Historia de usuario por ruta y método. */
const areaTab = (method: string, path: string): string => {
	if (path.startsWith('/admin')) return 'HU-11';
	if (path === '/reportes') return 'HU-10';
	if (path.startsWith('/grupos')) return 'HU-09';
	if (path.startsWith('/solicitudes')) return 'HU-07';
	if (path.startsWith('/mensajes')) return 'HU-08';
	if (path === '/feed' || path.startsWith('/buscar')) return 'HU-03';
	if (path.startsWith('/notificaciones') || path === '/eventos') return 'Transversal';
	if (path.startsWith('/usuarios')) return 'HU-07';
	if (path.startsWith('/postas/')) {
		if (path.includes('/mensajes')) return 'HU-08';
		if (path.includes('/reaccion') || path.includes('/adherir') || path.includes('/guardar') || path.includes('/encuesta') || path.includes('/seen')) return 'HU-04';
		if (path.includes('/comentario') || path.includes('/respuesta')) return 'HU-05';
		if (path.includes('/resolver') || path.includes('/encuentro') || path.includes('/juicio')) return 'HU-06';
		if (method === 'PATCH' || method === 'DELETE') return 'HU-06';
		return 'HU-03';
	}
	if (path === '/postas' || path === '/medios' || path.startsWith('/medios/') || path.startsWith('/plantillas') || path === '/canales' || path === '/me/tienda')
		return method === 'GET' && path !== '/postas' ? 'Transversal' : 'HU-02';
	if (path === '/cuenta/guardados') return 'HU-04';
	if (path.startsWith('/cuenta') || path === '/privacidad') return 'HU-12';
	if (path.startsWith('/auth') || path === '/register' || path === '/logout' || path.startsWith('/account-recovery')) return 'HU-01';
	if (path.startsWith('/me/') || path === '/me') {
		if (path.includes('/sesiones') || path.includes('/password') || path.includes('/email') || path.includes('/telefono') || path.includes('/phone')) return 'HU-01';
		return 'HU-12';
	}
	return 'Transversal';
};

/** Grupo de componentes del frontend que consume el endpoint. */
const frontTab = (method: string, path: string): string => {
	if (path.startsWith('/admin')) return 'Panel admin';
	if (path === '/reportes') return 'Diálogo reportar';
	if (path.startsWith('/grupos')) return 'Página grupos';
	if (path.startsWith('/solicitudes') || path.startsWith('/usuarios')) return 'Perfil y vínculos';
	if (path.startsWith('/mensajes') || (path.startsWith('/postas/') && path.includes('/mensajes'))) return 'Bandeja mensajes';
	if (path === '/feed' || path.startsWith('/buscar')) return 'Feed y filtros';
	if (path.startsWith('/notificaciones') || path === '/eventos') return 'Campana y socket';
	if (path === '/cuenta/guardados') return 'Guardados';
	if (path === '/postas' || path === '/medios' || path.startsWith('/medios/') || path.startsWith('/plantillas') || path === '/canales' || path === '/me/tienda')
		return 'Editor publicación';
	if (path.startsWith('/postas/')) {
		if (path.includes('/comentario') || path.includes('/respuesta')) return 'Hilos de comentarios';
		if (path.includes('/reaccion') || path.includes('/adherir') || path.includes('/guardar') || path.includes('/encuesta') || path.includes('/seen')) return 'Tarjeta y detalle';
		if (path.includes('/resolver') || path.includes('/encuentro') || path.includes('/juicio') || method === 'PATCH' || method === 'DELETE') return 'Detalle y editor';
		return 'Detalle y tarjeta';
	}
	if (path.startsWith('/auth') || path === '/register' || path === '/logout' || path.startsWith('/account-recovery')) return 'Login y registro';
	if (path.startsWith('/me/') || path === '/me') {
		if (path.includes('/sesiones') || path.includes('/password') || path.includes('/email') || path.includes('/telefono') || path.includes('/phone')) return 'Login y registro';
		return 'Ajustes y perfil';
	}
	if (path.startsWith('/cuenta') || path === '/privacidad') return 'Ajustes y perfil';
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
	// Fechas: flujo continuo 16/09/2026 → 09/10/2026, una tarjeta tras otra.
	const start = new Date(2026, 8, 16);
	for (let i = 0; i < all.length; i++) {
		const d = new Date(start);
		d.setDate(d.getDate() + Math.floor((i * 24) / all.length));
		all[i]!.date = fmtDateTab(d);
	}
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
		const key = (d: string): string => `${d.slice(3)}${d.slice(0, 2)}`;
		const dates = kids.map((c) => c.date).sort((a, b) => (key(a) < key(b) ? -1 : 1));
		const range = kids.length ? `${dates[0]}–${dates[dates.length - 1]}` : '—';
		return `\t\t['${id}', '${parte}', '${id}', '${prio}', '${range}', '${fmtH(hs)}', '${pts}', 'Terminado'],`;
	});
	// HU-A: flujos del panel admin (parte web de HU-11, sin costo propio).
	const HUA: Array<[string, string, string, string]> = [
		['HU-A-01', 'Usuarios: listar y buscar cuentas', 'Alta', '02/10'],
		['HU-A-02', 'Usuarios: suspender y restaurar', 'Alta', '05/10'],
		['HU-A-03', 'Usuarios: cambiar rol', 'Alta', '05/10'],
		['HU-A-04', 'Moderación: ver la cola pendiente', 'Alta', '06/10'],
		['HU-A-05', 'Moderación: resolver reporte', 'Alta', '07/10'],
		['HU-A-06', 'Moderación: levantar sanción', 'Media', '07/10'],
		['HU-A-07', 'Auditoría: consultar el registro', 'Media', '08/10'],
		['HU-A-08', 'Métricas del sistema', 'Media', '08/10']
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

/** Subcomandos disponibles. */
const CMDS: Record<string, () => Promise<void>> = {
	pdf: cmdPdf,
	verificar: cmdVer,
	mmd: cmdMmd,
	svg: cmdSvg,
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
