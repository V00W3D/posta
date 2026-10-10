// Capturas anotadas del Manual (capítulo 10) sobre el entorno real.
// Uso: bun scripts/manual-anotado.ts
// Genera: manual-paso-*.png a 1440 px en static/capturas, con anillo
// naranja + círculo numerado sobre cada control explicado.

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const DIR = dirname(fileURLToPath(import.meta.url));
const OUT = join(DIR, '..', 'static', 'capturas');
const FE = 'http://127.0.0.1:1420';
const BE = 'http://127.0.0.1:8081';

const entrar = async (identifier: string, password: string): Promise<string> => {
	const login = await fetch(`${BE}/auth/login`, {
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
const MARCAR =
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

const LIMPIAR = `( ) => {
		document.querySelectorAll('.posta-marca').forEach((b) => b.remove());
		document.querySelectorAll('*').forEach((x) => {
			if (x.style.outlineColor === 'rgb(240, 96, 1)') { x.style.outline = ''; x.style.outlineOffset = ''; }
		});
		return 1;
	}`;
const sid = await entrar('jefe_test', 'Jefe1234');
const sidAdmin = await entrar('admin', 'Admin1234!');
const yo = (await fetch(`${BE}/auth/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE}/feed`).then((r) => r.json())) as Array<{ id: string }>
)[0]?.id;
if (!postId) throw new Error('feed vacío');

await conPagina(9349, async ({ send, expr }) => {
	const foto = async (nombre: string) => {
		const data = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
		writeFileSync(join(OUT, `${nombre}.png`), Buffer.from(data.data, 'base64'));
		console.log(`[anotado] ${nombre}.png`);
	};
	const ir = async (url: string, espera = 2500) => {
		await send('Page.navigate', { url });
		await Bun.sleep(espera);
	};
	const marcar = async (lances: Array<[string, number, string?]>) => {
		const r = (await expr(`(${MARCAR})(${JSON.stringify(lances)})`)) as number[];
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
	await ir(`${FE}/register`);
	await marcar([
		['main form input', 1],
		['main form input[type="email"]', 2]
	]);
	await foto('manual-paso-registro');

	// 2. Feed.
	// Queda: buscador, pestañas por canal, botón Publicar.
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });
	await ir(`${FE}/feed`);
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
	await expr(`(${LIMPIAR})()`);
	const DIALOGO = '[role="dialog"], dialog';
	await marcar([
		['texto:Mercado', 1, DIALOGO],
		['textarea, [contenteditable]', 2, DIALOGO],
		['texto:Publicar', 3, DIALOGO]
	]);
	await foto('manual-paso-publicar');

	// 4. Detalle.
	await ir(`${FE}/feed?post=${postId}`);
	await Bun.sleep(2000);
	await marcar([
		['texto:todavía sin', 1],
		['article textarea, main textarea, [contenteditable]', 2],
		['texto:@jefe_test', 3]
	]);
	await foto('manual-paso-detalle');

	// 5. Mensajes.
	await ir(`${FE}/mensajes`);
	await marcar([
		['texto:Nuevo', 1],
		['texto:Chats', 2]
	]);
	await foto('manual-paso-mensajes');

	// 6. Grupos.
	await ir(`${FE}/grupos`);
	await marcar([
		['texto:Crear grupo', 1]
	]);
	await foto('manual-paso-grupos');

	// 7. Perfil propio: pestañas y reacción.
	await ir(`${FE}/user/${yo.username}`);
	await marcar([
		['texto:Editar perfil', 1],
		['texto:todavía sin', 2]
	]);
	await foto('manual-paso-perfil');

	// 8. Admin.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE}/admin`);
	await marcar([
		['texto:Usuarios', 1],
		['texto:Reportes', 2],
		['texto:Auditoría', 3]
	]);
	await foto('manual-paso-admin');
});
