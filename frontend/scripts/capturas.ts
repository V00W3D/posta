// Retoma las capturas del Anexo F sobre el entorno real (backend con seed +
// frontend dev). Uso: bun scripts/capturas.ts
// Genera: cartelera-claro, cartelera-oscuro, formulario-mapa (formulario
// real de publicación), estado-vacio y detalle-posta a 1440 px.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const DIR = dirname(fileURLToPath(import.meta.url));
const OUT = join(DIR, '..', 'static', 'capturas');
const FE = 'http://127.0.0.1:1420';
const BE = 'http://127.0.0.1:8081';

const login = await fetch(`${BE}/auth/login`, {
	method: 'POST',
	headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:1420' },
	body: JSON.stringify({ identifier: 'jefe_test', password: 'Jefe1234' })
});
if (!login.ok) throw new Error(`login: ${login.status}`);
const sid = (login.headers.get('set-cookie') ?? '').match(/posta_sid=([^;]+)/)?.[1];
if (!sid) throw new Error('sin cookie posta_sid');

const postId = (
	(await fetch(`${BE}/feed`).then((r) => r.json())) as Array<{ id: string }>
)[0]?.id;
if (!postId) throw new Error('feed vacío');

await conPagina(9348, async ({ send, expr }) => {
	const foto = async (nombre: string) => {
		const data = (await send('Page.captureScreenshot', { format: 'png' })) as { data: string };
		writeFileSync(join(OUT, `${nombre}.png`), Buffer.from(data.data, 'base64'));
		console.log(`[capturas] ${nombre}.png`);
	};
	const ir = async (url: string, espera = 2500) => {
		await send('Page.navigate', { url });
		await Bun.sleep(espera);
	};
	await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
	await send('Network.setCookie', { name: 'posta_sid', value: sid, domain: '127.0.0.1' });

	// 1. Cartelera clara.
	await expr(`localStorage.setItem('posta-tema', 'claro')`);
	await ir(`${FE}/feed`);
	await foto('cartelera-claro');

	// 2. Cartelera oscura.
	await expr(`localStorage.setItem('posta-tema', 'oscuro')`);
	await ir(`${FE}/feed`);
	await foto('cartelera-oscuro');

	// 3. Formulario de publicación (tema claro).
	await expr(`localStorage.setItem('posta-tema', 'claro')`);
	await ir(`${FE}/feed`);
	await expr(`[...document.querySelectorAll('button')].find((b) => /publicar/i.test(b.textContent ?? ''))?.click()`);
	await Bun.sleep(2000);
	await foto('formulario-mapa');

	// 4. Estado vacío.
	await ir(`${FE}/feed?q=zzzsinresultados`);
	await foto('estado-vacio');

	// 5. Detalle expandido.
	await ir(`${FE}/feed?post=${postId}`);
	await foto('detalle-posta');
});
console.log('[capturas] listo');
