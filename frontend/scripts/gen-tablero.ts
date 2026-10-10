// Genera las tarjetas HD del tablero Kanban desde el registro real de rutas.
// Uso: bun scripts/gen-tablero.ts (escribe contenido/tablero-cards.ts).
// Reglas documentadas en el capítulo 8: prioridad por método y área;
// puntos de seguimiento 1 (lectura) / 2 (escritura) / 3 (administración).
// El póker estimó agregados TJ (§7.3); no se subdivide a posteriori.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = join(ROOT, 'src/lib/core/rutas.ts');
const DEST = join(ROOT, 'src/lib/features/carpeta/contenido/tablero-cards.ts');

/** Área funcional por ruta y método para la columna Historia. */
const areaOf = (key: string, method: string, path: string): string => {
	if (path.startsWith('/admin')) return 'HU-11';
	if (path === '/reportes') return 'HU-10';
	if (path.startsWith('/grupos')) return 'HU-09';
	if (path.startsWith('/solicitudes')) return 'HU-07';
	if (path.startsWith('/mensajes')) return 'HU-08';
	if (path === '/feed' || path.startsWith('/buscar')) return 'HU-03';
	if (path.startsWith('/notificaciones') || path === '/eventos') return 'Transversal';
	if (path.startsWith('/usuarios')) return 'HU-07';
	if (path.startsWith('/postas/')) {
		if (path.includes('/mensajes')) return 'HU-05';
		if (path.includes('/reaccion') || path.includes('/adherir') || path.includes('/guardar') || path.includes('/encuesta') || path.includes('/seen')) return 'HU-04';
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
		if (path.includes('/exportar') || path.includes('/ajustes') || path.includes('/push') || path.includes('/perfil') || path.includes('/terminos')) return 'HU-12';
		if (path.includes('/sesiones') || path.includes('/password') || path.includes('/email') || path.includes('/telefono') || path.includes('/phone')) return 'HU-01';
		return 'HU-12';
	}
	return 'Transversal';
};

const main = async (): Promise<void> => {
	const src = await Bun.file(RUTAS).text();
	const re = /^\t([A-Za-z]+): \{ method: '(GET|POST|PUT|PATCH|DELETE|HEAD)' as const, path: .*?(`[^`]*`|'[^']*')/gm;
	const rows: string[] = [];
	const sum = new Map<string, number>();
	let n = 0;
	let m: RegExpExecArray | null;
	while ((m = re.exec(src)) !== null) {
		n++;
		const key = m[1]!;
		const method = m[2]!;
		const rawPath = m[3]!.slice(1, -1).replace(/\$\{[^}]*\}/g, ':id');
		const admin = rawPath.startsWith('/admin');
		const write = method !== 'GET' && method !== 'HEAD';
		const prioridad = admin || method === 'POST' ? 'Alta' : 'Media';
		const puntos = admin ? '3' : write ? '2' : '1';
		const historia = areaOf(key, method, rawPath);
		sum.set(historia, (sum.get(historia) ?? 0) + Number(puntos));
		rows.push(
			`\t\t['HD-${String(n).padStart(3, '0')}', '${key} (${method} ${rawPath})', '${historia}', '${prioridad}', '${puntos}', 'Terminado'],`
		);
	}
	// HU: una tarjeta por historia de usuario; puntos = suma de sus HD.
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
	const huRows = PARTES.map(
		([id, parte, prio]) => `\t\t['${id}', '${parte}', '${id}', '${prio}', '${sum.get(id) ?? 0}', 'Terminado'],`
	);
	// HU-A: flujos del panel admin (parte web de HU-11).
	const HUA: Array<[string, string, string]> = [
		['HU-A-01', 'Usuarios: listar y buscar cuentas', 'Alta'],
		['HU-A-02', 'Usuarios: suspender y restaurar', 'Alta'],
		['HU-A-03', 'Usuarios: cambiar rol', 'Alta'],
		['HU-A-04', 'Moderación: ver la cola pendiente', 'Alta'],
		['HU-A-05', 'Moderación: resolver reporte (descartar, ocultar, advertir, suspender, baja)', 'Alta'],
		['HU-A-06', 'Moderación: levantar sanción', 'Media'],
		['HU-A-07', 'Auditoría: consultar el registro', 'Media'],
		['HU-A-08', 'Métricas del sistema', 'Media']
	];
	const huaRows = HUA.map(([id, parte, prio]) => `\t\t['${id}', '${parte}', 'HU-11', '${prio}', '—', 'Terminado'],`);
	const head = `// Tarjetas HD generadas por scripts/gen-tablero.ts desde src/lib/core/rutas.ts.
// NO editar a mano: regenerar con bun scripts/gen-tablero.ts.
// Revisión: ${new Date().toISOString().slice(0, 10)} — ${n} endpoints.
`;
	await Bun.write(
		DEST,
		`${head}\n/** Símbolo exportado \`HD_ROWS\`. */\nexport const HD_ROWS: string[][] = [\n${rows.join('\n')}\n];\n\n/** Símbolo exportado \`HU_ROWS\`. */\nexport const HU_ROWS: string[][] = [\n${huRows.join('\n')}\n];\n\n/** Símbolo exportado \`HUA_ROWS\`. */\nexport const HUA_ROWS: string[][] = [\n${huaRows.join('\n')}\n];\n`
	);
	console.log(`[gen-tablero] ${n} HD + ${huRows.length} HU + ${huaRows.length} HU-A → tablero-cards.ts`);
};

await main();
