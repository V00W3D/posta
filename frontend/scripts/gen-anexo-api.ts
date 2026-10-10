// Genera las filas del Anexo B (contrato-api) desde el registry real del backend.
// Uso: bun scripts/gen-anexo-api.ts (también vía bun run carpeta:api).
// La tabla deja de derivar a mano: si el registry cambia, se regenera.

import { apiRoutes } from '../../backend/src/api/index.ts';
import { requireAdmin, requireSession } from '../../backend/src/api/middleware/auth.ts';

const ORDEN_METODO = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** Acceso visible a partir de los guards del contrato. */
const accesoOf = (guards: Array<{ name?: string }>): string => {
	const names = guards.map((g) => g.name ?? '');
	if (guards.includes(requireAdmin as never) || names.includes('requireAdmin')) return 'Admin';
	const anonAdmin = guards.some(
		(g) => (g.name ?? '') === '' && Function.prototype.toString.call(g).includes('row.rol')
	);
	if (anonAdmin) return 'Admin';
	if (guards.includes(requireSession as never) || names.includes('requireSession')) return 'Sesión';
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
