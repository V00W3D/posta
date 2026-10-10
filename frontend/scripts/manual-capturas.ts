// Capturas del Manual de Usuario (Anexo J) sobre el entorno real.
// Uso: bun scripts/manual-capturas.ts
// Genera: manual-*.png a 1440 px en static/capturas.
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

const sid = await entrar('jefe_test', 'Jefe1234');
const sidAdmin = await entrar('admin', 'Admin1234!');
const yo = (await fetch(`${BE}/auth/me`, { headers: { cookie: `posta_sid=${sid}` } }).then((r) => r.json())) as {
	username: string;
};
const postId = (
	(await fetch(`${BE}/feed`).then((r) => r.json())) as Array<{ id: string }>
)[0]?.id;
if (!postId) throw new Error('feed vacío');

await conPagina(9348, async ({ send, expr }) => {
	const foto = async (nombre: string) => {
		const data = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
		writeFileSync(join(OUT, `${nombre}.png`), Buffer.from(data.data, 'base64'));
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
	await ir(`${FE}/login`);
	await foto('manual-login');
	await ir(`${FE}/register`);
	await foto('manual-registro');
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });

	// Recorrer y publicar.
	await ir(`${FE}/feed`);
	await foto('manual-feed');
	await expr(
		`[...document.querySelectorAll('button')].find((b) => /publicar/i.test(b.textContent ?? ''))?.click()`
	);
	await Bun.sleep(2000);
	await foto('manual-publicar');

	// Detalle e interacción.
	await ir(`${FE}/feed?post=${postId}`);
	await Bun.sleep(2000);
	await foto('manual-detalle');

	// Conversación y grupos.
	await ir(`${FE}/mensajes`);
	await foto('manual-mensajes');
	await ir(`${FE}/grupos`);
	await foto('manual-grupos');

	// Estado vacío del feed.
	await ir(`${FE}/feed?q=zzzsinresultados`);
	await foto('estado-vacio');

	// Perfil y ajustes.
	await ir(`${FE}/user/${yo.username}`);
	await foto('manual-perfil');
	await ir(`${FE}/ajustes`);
	await foto('manual-ajustes');

	// Administración.
	await send('Network.setCookie', { name: 'posta_sid', value: sidAdmin, domain: '127.0.0.1' });
	await ir(`${FE}/admin`);
	await foto('manual-admin');
});
