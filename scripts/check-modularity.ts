// TYPE: Functional
// ROLE: Verificar que ningún módulo importe internos de otro módulo.
// RESPONSIBILITY: Fallar si un archivo dentro de un módulo importa de otro módulo por ruta profunda.
// MAIN OPERATION: revisarModularidad (recorre features/ y modules/ y valida importaciones cruzadas).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Raíz de módulos y prefijo de importación con el que se cruza la frontera. */
const ROOTS = [
	{ dir: 'frontend/src/lib/features', prefix: 'features/' },
	{ dir: 'backend/src/api/modules', prefix: 'modules/' },
] as const;

const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Junta todos los archivos fuente bajo un directorio. */
const listarFuentes = (dir: string): string[] => {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...listarFuentes(full));
		else if (/\.(ts|svelte)$/.test(entry) && !entry.endsWith('.test.ts')) out.push(full);
	}
	return out;
};

/** Resuelve a qué módulo pertenece una importación, o null si no cruza módulos. */
const moduloDestino = (importPath: string, prefix: string): string | null => {
	const idx = importPath.indexOf(prefix);
	if (idx === -1) return null;
	const rest = importPath.slice(idx + prefix.length);
	const mod = rest.split('/')[0];
	return mod && mod !== '' ? mod : null;
};

/**
 * Revisa que las importaciones entre módulos pasen solo por `index.ts`.
 * Devuelve la lista de violaciones `origen → importado`.
 */
export const revisarModularidad = (repoRoot: string): string[] => {
	const violaciones: string[] = [];
	for (const { dir, prefix } of ROOTS) {
		const base = join(repoRoot, dir);
		for (const file of listarFuentes(base)) {
			const modOrigen = relative(base, file).split('/')[0];
			const contenido = readFileSync(file, 'utf8');
			for (const m of contenido.matchAll(IMPORT_RE)) {
				const importPath = m[1] ?? m[2];
				if (!importPath) continue;
				const modDest = moduloDestino(importPath, prefix);
				if (!modDest || modDest === modOrigen) continue;
				const dentro = importPath.slice(importPath.indexOf(prefix) + prefix.length);
				if (dentro === modDest || dentro === `${modDest}/index` || dentro.startsWith(`${modDest}/index.`)) continue;
				violaciones.push(`${relative(repoRoot, file)} → ${importPath}`);
			}
		}
	}
	return violaciones;
};

const raiz = process.cwd();
const violaciones = revisarModularidad(raiz);
if (violaciones.length > 0) {
	console.error(`Modularidad: ${violaciones.length} importación(es) interna(s) entre módulos (solo index.ts):`);
	for (const v of violaciones) console.error(`  ${v}`);
	process.exit(1);
}
console.log('Modularidad: sin importaciones internas entre módulos.');
