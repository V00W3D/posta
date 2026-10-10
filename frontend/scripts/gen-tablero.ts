// Genera las tarjetas del tablero Kanban desde el registro real de rutas.
// Uso: bun scripts/gen-tablero.ts (escribe contenido/tablero-cards.ts).
// Regla 1 endpoint = 2 tarjetas: HDB (backend) + HDF (frontend, grupo de
// componentes que consume el endpoint). Tipos: HU (parte), HU-A (flujo admin),
// HD (trabajo). Fórmula de horas en el capítulo 8: puntos por tarjeta,
// tarifa = 95 / puntos totales, redondeo a 0.05 h con cierre exacto.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = join(ROOT, 'src/lib/core/rutas.ts');
const DEST = join(ROOT, 'src/lib/features/carpeta/contenido/tablero-cards.ts');

/** Historia de usuario por ruta y método. */
const areaOf = (method: string, path: string): string => {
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
const frontOf = (method: string, path: string): string => {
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
const pointsOf = (admin: boolean, write: boolean): number => (admin ? 3 : write ? 2 : 1);

const fmtDate = (d: Date): string =>
	`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

const main = async (): Promise<void> => {
	const src = await Bun.file(RUTAS).text();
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
		const pts = pointsOf(admin, write);
		const story = areaOf(method, rawPath);
		const label = `${method} ${rawPath}`;
		back.push({ id: `HDB-${String(n).padStart(3, '0')}`, unit: `${key} (${label})`, story, prio, date: '', pts, hours: 0 });
		front.push({ id: `HDF-${String(n).padStart(3, '0')}`, unit: `${frontOf(method, rawPath)} · ${label}`, story, prio, date: '', pts: write ? 2 : 1, hours: 0 });
	}
	const all = [...back, ...front];
	// Fechas: flujo continuo 16/09/2026 → 09/10/2026, una tarjeta tras otra.
	const start = new Date(2026, 8, 16);
	for (let i = 0; i < all.length; i++) {
		const d = new Date(start);
		d.setDate(d.getDate() + Math.floor((i * 24) / all.length));
		all[i]!.date = fmtDate(d);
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
		DEST,
		`${head}\n/** Símbolo exportado \`HD_ROWS\`. */\nexport const HD_ROWS: string[][] = [\n${[...back, ...front].map(row).join('\n')}\n];\n\n/** Símbolo exportado \`HU_ROWS\`. */\nexport const HU_ROWS: string[][] = [\n${huRows.join('\n')}\n];\n\n/** Símbolo exportado \`HUA_ROWS\`. */\nexport const HUA_ROWS: string[][] = [\n${huaRows.join('\n')}\n];\n`
	);
	console.log(`[gen-tablero] ${totalPts} pts, tarifa ${(rate).toFixed(4)} h/pt, total ${totalH.toFixed(2)} h → ${back.length} HDB + ${front.length} HDF + ${huRows.length} HU + ${huaRows.length} HU-A`);
};

await main();
