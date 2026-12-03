// TYPE: Functional
// ROLE: Regenera las capturas del manual de usuario desde la app viva.
// RESPONSIBILITY: Levantar la app si hace falta, iniciar sesión, recorrer las
//   paradas y escribir cada PNG de 1440 px en static/capturas.
// MAIN OPERATION: bun scripts/capturas.ts  (o :capturas en package.json)
// DEFINES: PARADAS.

import { join } from 'node:path';
import { copyFileSync, writeFileSync } from 'node:fs';
import { conPagina, type Pagina } from './cdp.ts';

const RAIZ = join(import.meta.dirname, '..');
const SALIDA = join(RAIZ, 'static', 'capturas');
const WEB = 'http://127.0.0.1:1420';
const API = 'http://127.0.0.1:8081';
const ANCHO = 1440;
const ALTO = 1000;
const LOGIN = { identifier: 'admin@posta.local', password: 'Admin1234!' };

/** Una captura del manual: archivo, ruta y cómo saber que la pantalla terminó de pintar. */
type Parada = { archivo: string; ruta: string; listo: string; anonima?: boolean };

/** Estado del backend: objetos que la app real tiene cargados. */
const primerPost = async (pagina: Pagina): Promise<string | null> =>
	pagina.expr(`fetch('${API}/postas?limit=1').then(r=>r.json()).then(a=>a[0]?.id ?? null)`);

const primerGrupo = async (pagina: Pagina): Promise<string | null> =>
	pagina.expr(`fetch('${API}/grupos').then(r=>r.json()).then(a=>a[0]?.slug ?? null)`);

const otroUsuario = async (pagina: Pagina): Promise<string | null> =>
	pagina.expr(`fetch('${API}/postas?limit=20').then(r=>r.json()).then(a=>(a.find(p=>p.author_username!=='admin')??a[0])?.author_username ?? null)`);

/** Pasos del manual que muestran la misma pantalla que su sección. */
const PASOS: readonly (readonly [string, string])[] = [
	['manual-paso-feed', 'manual-feed'],
	['manual-paso-publicar', 'manual-publicar'],
	['manual-paso-buscar', 'manual-buscar'],
	['manual-paso-guardados', 'manual-guardados'],
	['manual-paso-mensajes', 'manual-mensajes'],
	['manual-paso-notificaciones', 'manual-notificaciones'],
	['manual-paso-grupos', 'manual-grupos'],
	['manual-paso-grupo-detalle', 'manual-grupo-detalle'],
	['manual-paso-detalle', 'manual-detalle'],
	['manual-paso-perfil', 'manual-perfil'],
	['manual-paso-perfil-ajeno', 'manual-perfil-ajeno'],
	['manual-paso-admin', 'manual-admin'],
	['manual-paso-admin-reportes', 'manual-admin-reportes'],
	['manual-paso-datos', 'manual-datos'],
	['manual-paso-seguridad', 'manual-seguridad'],
	['manual-paso-sesiones', 'manual-sesiones'],
	['manual-paso-solicitudes', 'manual-solicitudes'],
	['manual-paso-registro', 'manual-registro']
];

/** Lista de paradas: el manual referencia estos 42 nombres. */
const paradas = (post: string, grupo: string | null, otro: string): Parada[] => {
	const detalle = post ? `/postas/${post}` : '/inicio';
	const grupoDetalle = grupo ? `/grupo/${grupo}` : '/grupos';
	const base: Parada[] = [
		{ archivo: 'manual-feed.png', ruta: '/inicio', listo: 'article' },
		{ archivo: 'manual-detalle.png', ruta: detalle, listo: 'article, main h1' },
		{ archivo: 'manual-publicar.png', ruta: '/inicio?publicar=1', listo: 'form, textarea' },
		{ archivo: 'manual-buscar.png', ruta: '/inicio?q=plaza', listo: 'main' },
		{ archivo: 'manual-guardados.png', ruta: '/guardados', listo: 'main' },
		{ archivo: 'manual-mensajes.png', ruta: '/mensajes', listo: 'main' },
		{ archivo: 'manual-notificaciones.png', ruta: '/notificaciones', listo: 'main' },
		{ archivo: 'manual-grupos.png', ruta: '/grupos', listo: 'main' },
		{ archivo: 'manual-grupo-nuevo.png', ruta: '/grupos/nuevo', listo: 'form' },
		{ archivo: 'manual-grupo-detalle.png', ruta: grupoDetalle, listo: 'main' },
		{ archivo: 'manual-ajustes.png', ruta: '/ajustes', listo: 'main' },
		{ archivo: 'manual-datos.png', ruta: '/ajustes/datos', listo: 'main' },
		{ archivo: 'manual-seguridad.png', ruta: '/ajustes/seguridad', listo: 'main' },
		{ archivo: 'manual-sesiones.png', ruta: '/ajustes/seguridad', listo: 'main' },
		{ archivo: 'manual-solicitudes.png', ruta: '/solicitudes', listo: 'main' },
		{ archivo: 'manual-perfil.png', ruta: '/persona/admin', listo: 'main' },
		{ archivo: 'manual-perfil-ajeno.png', ruta: `/persona/${otro}`, listo: 'main' },
		{ archivo: 'manual-admin.png', ruta: '/admin', listo: 'table' },
		{ archivo: 'manual-admin-reportes.png', ruta: '/admin?tab=reportes', listo: 'table' },
		{ archivo: 'manual-admin-auditoria.png', ruta: '/admin?tab=auditoria', listo: 'table' },
		{ archivo: 'manual-post-nueva.png', ruta: '/inicio?publicar=1', listo: 'form' },
		{ archivo: 'estado-vacio.png', ruta: '/inicio?q=zzzzzz', listo: 'main' }
	];
	return base;
};

/** Espera a que la app pinte: `listo` es un selector CSS o `null` (solo carga). */
const esperar = async (pagina: Pagina, listo: string, ms = 12000): Promise<boolean> => {
	const t0 = Date.now();
	// Con el equipo cargado una pantalla puede no pintar en 12 s (una sola
	// llamada a la API lenta y se queda en esqueleto). Se reintenta una vez
	// recargando: es más barato que rehacer las 43 capturas.
	while (Date.now() - t0 < ms) {
		const ok = await pagina.expr(
			`(() => document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(listo)}))()`
		);
		if (ok) {
			await Bun.sleep(350); // deja asentar fuentes y transiciones
			return true;
		}
		await Bun.sleep(150);
	}
	return false;
};

/** Levanta un servicio si el puerto está cerrado y espera a que responda. */
const asegurar = async (url: string, comando: string[], cwd: string): Promise<() => void> => {
	try {
		await fetch(url);
		return () => {};
	} catch {
		const proc = Bun.spawn(comando, { cwd, stdout: 'ignore', stderr: 'ignore' });
		const t0 = Date.now();
		while (Date.now() - t0 < 60000) {
			try {
				await fetch(url);
				return () => proc.kill();
			} catch {
				await Bun.sleep(300);
			}
		}
		proc.kill();
		throw new Error(`no levantó ${url} en 60 s`);
	}
};

const apagarBackend = await asegurar(`${API}/openapi.json`, ['bun', 'run', 'src/index.ts'], join(RAIZ, '..', 'backend'));
const apagarFrontend = await asegurar(WEB, ['bun', 'run', 'dev'], RAIZ);

let escritas = 0;
let faltantes: string[] = [];
try {
	await conPagina(async (pagina) => {
		await pagina.send('Page.enable');
		await pagina.send('Emulation.setDeviceMetricsOverride', {
			width: ANCHO,
			height: ALTO,
			deviceScaleFactor: 1,
			mobile: false
		});

		const post = await primerPost(pagina);
		if (!post) throw new Error('no hay postas: sembrá datos antes de capturar');

		// 1) Pantallas anónimas: se capturan antes de abrir sesión, si no /ingresar
		//    redirige al feed y la captura mostraría otra cosa.
		const anonimas: Parada[] = [
			{ archivo: 'manual-login.png', ruta: '/ingresar', listo: 'input' },
			{ archivo: 'manual-registro.png', ruta: '/crear-cuenta', listo: 'form' },
			{ archivo: 'manual-recupero.png', ruta: '/recuperar', listo: 'input' }
		];
		for (const parada of anonimas) {
			await pagina.send('Page.navigate', { url: WEB + parada.ruta });
			if (!(await esperar(pagina, parada.listo))) {
				faltantes.push(parada.archivo);
				continue;
			}
			const shot = await pagina.send('Page.captureScreenshot', { format: 'png' });
			if (typeof shot?.data !== 'string') {
				faltantes.push(parada.archivo);
				continue;
			}
			writeFileSync(join(SALIDA, parada.archivo), Buffer.from(shot.data, 'base64'));
			escritas += 1;
		}

		// 2) Sesión y pantallas internas.
		const estado = await pagina.expr(
			`fetch('${API}/sesiones',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify(LOGIN)})}).then(r=>r.status)`
		);
		if (estado !== 201) throw new Error(`login falló: ${estado}`);

		const grupo = await primerGrupo(pagina);
		const otro = (await otroUsuario(pagina)) ?? 'admin';

		for (const parada of paradas(post, grupo, otro).filter((p) => !p.anonima)) {
			await pagina.send('Page.navigate', { url: WEB + parada.ruta });
			let ok = await esperar(pagina, parada.listo);
			if (!ok) {
				await pagina.send('Page.navigate', { url: WEB + parada.ruta });
				ok = await esperar(pagina, parada.listo);
			}
			if (!ok) {
				faltantes.push(parada.archivo);
				continue;
			}
			const shot = await pagina.send('Page.captureScreenshot', { format: 'png' });
			if (typeof shot?.data !== 'string') {
				faltantes.push(parada.archivo);
				continue;
			}
			writeFileSync(join(SALIDA, parada.archivo), Buffer.from(shot.data, 'base64'));
			escritas += 1;
		}
	});
} finally {
	apagarFrontend();
	apagarBackend();
}

// Los pasos reutilizan la captura de su sección: misma pantalla, mismo PNG.
for (const [paso, origen] of PASOS) {
	copyFileSync(join(SALIDA, `${origen}.png`), join(SALIDA, `${paso}.png`));
	escritas += 1;
}

console.log(`capturas escritas: ${escritas} en ${SALIDA}`);
if (faltantes.length) {
	console.log(`sin pintar (${faltantes.length}): ${faltantes.join(', ')}`);
	process.exitCode = 1;
}
