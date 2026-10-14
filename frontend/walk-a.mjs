import { chromium } from 'playwright-core';

const FE = 'http://127.0.0.1:1420';
const OUT = '/home/v00w3d/Escritorio/posta/privado/fotos-situaciones';
const exe = '/home/v00w3d/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';

const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const shot = async (n, extra = '') => {
	await page.waitForTimeout(1200);
	await page.screenshot({ path: `${OUT}/${n}.png` });
	console.log(n, extra, '->', page.url());
};
const go = async (n, url) => {
	try { await page.goto(url, { waitUntil: 'networkidle' }); }
	catch { await page.waitForTimeout(2000); }
	await shot(n);
};

await go('001', `${FE}/`);
await go('002', `${FE}/feed`);
await go('003', `${FE}/feed?canal=mercado`);
await go('004', `${FE}/feed?canal=eventos`);
await go('005', `${FE}/feed?canal=sistema`);
await go('006', `${FE}/feed?q=zapato`);
await go('007', `${FE}/feed?post=01a12199-d481-7e57-9fbd-fb86e5fd5b0c`);
await go('008', `${FE}/user/anonimo`);
await go('009', `${FE}/user/fotodos`);

// 010: guest pulsa Publicar
await page.goto(`${FE}/feed`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const pub = page.getByRole('button', { name: /publicar/i }).first();
if (await pub.count()) { await pub.click(); }
await shot('010', 'click publicar guest');
// 011: guest pulsa reaccionar
try {
	const reac = page.getByRole('button', { name: /reaccion|me gusta|❤|👍/i }).first();
	if (await reac.count()) await reac.click();
} catch {}
await shot('011', 'click reaccion guest');
// 012: guest abre comentarios
await page.goto(`${FE}/feed?post=01a12199-d481-7e57-9fbd-fb86e5fd5b0c`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
try {
	const com = page.getByRole('button', { name: /coment/i }).first();
	if (await com.count()) await com.click();
} catch {}
await shot('012', 'click comentar guest');
// 013: guest pulsa seguir
await page.goto(`${FE}/user/anonimo`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
try {
	const seg = page.getByRole('button', { name: /seguir/i }).first();
	if (await seg.count()) await seg.click();
} catch {}
await shot('013', 'click seguir guest');
// 014: guest charlar en mercado
await page.goto(`${FE}/feed?canal=mercado`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
try {
	const card = page.locator('[data-post-id]').first();
	if (await card.count()) await card.click();
	await page.waitForTimeout(1200);
	const ch = page.getByRole('button', { name: /charlar/i }).first();
	if (await ch.count()) await ch.click();
} catch (e) { console.log('014 warn', String(e).slice(0, 120)); }
await shot('014', 'click charlar guest');
// 015: guest asistir en evento
await page.goto(`${FE}/feed?canal=eventos`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
try {
	const card = page.locator('[data-post-id]').first();
	if (await card.count()) await card.click();
	await page.waitForTimeout(1200);
	const as = page.getByRole('button', { name: /voy|asistir|confirmar|sumo/i }).first();
	if (await as.count()) await as.click();
} catch (e) { console.log('015 warn', String(e).slice(0, 120)); }
await shot('015', 'click asistir guest');

// 016: register vacío
await go('016', `${FE}/register`);
// 019: foco en teléfono (solo foto del campo)
try {
	const tel = page.getByLabel(/teléfono/i).first();
	if (await tel.count()) await tel.focus();
} catch {}
await shot('019', 'campo telefono');
// 020: clave débil
try {
	const u = page.getByLabel(/usuario/i).first();
	const e = page.getByLabel(/email/i).first();
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await u.count()) await u.fill('unico' + Date.now() % 100000);
	if (await e.count()) await e.fill('unico' + Date.now() % 100000 + '@x.com');
	if (await p.count()) await p.fill('123');
	const sub = page.getByRole('button', { name: /crear|registrar|continuar/i }).first();
	if (await sub.count()) await sub.click();
} catch (e) { console.log('020 warn', String(e).slice(0, 120)); }
await shot('020', 'clave debil');
// 021: caps lock
try {
	await page.keyboard.press('CapsLock');
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await p.count()) { await p.focus(); await p.fill('ABCDEF'); }
} catch (e) { console.log('021 warn', String(e).slice(0, 120)); }
await shot('021', 'caps lock');
// 017: usuario tomado
await page.goto(`${FE}/register`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
try {
	const u = page.getByLabel(/usuario/i).first();
	const e = page.getByLabel(/email/i).first();
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await u.count()) await u.fill('anonimo');
	if (await e.count()) await e.fill('otro' + Date.now() % 100000 + '@x.com');
	if (await p.count()) await p.fill('Test1234!');
	const sub = page.getByRole('button', { name: /crear|registrar|continuar/i }).first();
	if (await sub.count()) await sub.click();
} catch (e) { console.log('017 warn', String(e).slice(0, 120)); }
await shot('017', 'usuario tomado');
// 018: email tomado
await page.goto(`${FE}/register`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
try {
	const u = page.getByLabel(/usuario/i).first();
	const e = page.getByLabel(/email/i).first();
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await u.count()) await u.fill('otro' + Date.now() % 100000);
	if (await e.count()) await e.fill('anonimo@posta.local');
	if (await p.count()) await p.fill('Test1234!');
	const sub = page.getByRole('button', { name: /crear|registrar|continuar/i }).first();
	if (await sub.count()) await sub.click();
} catch (e) { console.log('018 warn', String(e).slice(0, 120)); }
await shot('018', 'email tomado');
// 022: sin legales
await page.goto(`${FE}/register`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
try {
	const u = page.getByLabel(/usuario/i).first();
	const e = page.getByLabel(/email/i).first();
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await u.count()) await u.fill('legal' + Date.now() % 100000);
	if (await e.count()) await e.fill('legal' + Date.now() % 100000 + '@x.com');
	if (await p.count()) await p.fill('Test1234!');
	const sub = page.getByRole('button', { name: /crear|registrar|continuar/i }).first();
	if (await sub.count()) await sub.click();
} catch (e) { console.log('022 warn', String(e).slice(0, 120)); }
await shot('022', 'sin legales');
// 027: login mal
await page.goto(`${FE}/login`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
try {
	const i = page.getByLabel(/identidad|usuario|email/i).first();
	const p = page.getByLabel(/contraseña|clave/i).first();
	if (await i.count()) await i.fill('nadie');
	if (await p.count()) await p.fill('malmalmal');
	const sub = page.getByRole('button', { name: /ingresar|entrar|continuar/i }).first();
	if (await sub.count()) await sub.click();
} catch (e) { console.log('027 warn', String(e).slice(0, 120)); }
await shot('027', 'login mal');
// 028: 429 (reintentos)
try {
	for (let k = 0; k < 12; k++) {
		await page.goto(`${FE}/login`, { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(400);
		const i = page.getByLabel(/identidad|usuario|email/i).first();
		const p = page.getByLabel(/contraseña|clave/i).first();
		if (!await i.count()) break;
		await i.fill('nadie' + k);
		await p.fill('malmalmal');
		const sub = page.getByRole('button', { name: /ingresar|entrar|continuar/i }).first();
		if (await sub.count()) await sub.click();
		await page.waitForTimeout(600);
		const t = await page.textContent('body');
		if (t && /demasiados|esperá|429|intentos/i.test(t)) break;
	}
} catch (e) { console.log('028 warn', String(e).slice(0, 120)); }
await shot('028', '429');
// 032: recupero
await go('032', `${FE}/account-recovery`);
// 033: recupero código mal (pedir + código erróneo)
try {
	const i = page.getByLabel(/email|identidad/i).first();
	if (await i.count()) await i.fill('socio1@x.com');
	const sub = page.getByRole('button', { name: /enviar|continuar|recuperar/i }).first();
	if (await sub.count()) await sub.click();
	await page.waitForTimeout(1500);
	const cod = page.getByLabel(/código/i).first();
	if (await cod.count()) {
		await cod.fill('000000');
		const ok = page.getByRole('button', { name: /verificar|confirmar|continuar/i }).first();
		if (await ok.count()) await ok.click();
	}
} catch (e) { console.log('033 warn', String(e).slice(0, 120)); }
await shot('033', 'codigo mal');
// 037: mantenimiento
await go('037', `${FE}/mantenimiento`);
// 038: 404
await go('038', `${FE}/ruta-inexistente-xyz`);

await browser.close();
console.log('FIN A');
