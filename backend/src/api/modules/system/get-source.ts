// TYPE: Functional
// ROLE: Endpoints dev-only del mapa del sistema (árbol + fuente para /system).
// RESPONSIBILITY: Exponer el código como dato navegable solo en dev y loopback.
// MAIN OPERATION: listTree lista rutas con líneas; readSource devuelve contenido.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { getConnInfo } from 'hono/bun';
import type { Context } from 'hono';
import { env } from '../../../env.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

// Solo dev y loopback: en prod esto no existe (404 como si nada hubiera).
/** Responde 404 fuera de dev o fuera de loopback (IP real del socket). */
const localOnly = (c: Context): void => {
	if (env.BUN_MODE === 'prod') throw new HTTPException(404);
	const ip = getConnInfo(c).remote.address ?? '';
	const ok = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
	if (!ok) throw new HTTPException(403, { message: 'Sin permiso' });
};

const ROOT = resolve(import.meta.dir, '..', '..', '..', '..', '..');
const DIRS = ['backend/src', 'frontend/src', 'scripts'];
const OK_EXT = ['.ts', '.svelte', '.css', '.md', '.sh', '.sql'];

/** Una entrada del árbol: ruta relativa, líneas, clase y paths de contrato. */
/** Símbolo exportado `TreeEntry`. */
export type TreeEntry = { path: string; lines: number; kind: string; routes: string[] };

/** Símbolo exportado `SystemTree`. */
export const SystemTree = v.looseObject({
	files: v.array(
		v.looseObject({ path: v.string(), lines: v.number(), kind: v.string(), routes: v.array(v.string()) })
	),
	total: v.number()
});

/** Símbolo exportado `SystemSource`. */
export const SystemSource = v.looseObject({ path: v.string(), lines: v.number(), content: v.string() });

/** Símbolo exportado `ListTreeContract`. */
export const ListTreeContract = {
	path: '/system/tree',
	method: 'GET',
	summary: 'Code tree with line counts (dev local only).',
	tags: ['health'],
	guards: [],
	I: [],
	O: SystemTree,
	outcomes: { 200: 'Tree' },
	examples: [{ title: 'tree', answers: { files: [], total: 0 } }]
} satisfies Contract;

/** Símbolo exportado `ReadSourceContract`. */
export const ReadSourceContract = {
	path: '/system/source',
	method: 'GET',
	summary: 'Project file content (dev local only).',
	tags: ['health'],
	guards: [],
	I: [{ from: 'query', schema: v.looseObject({ path: v.string() }) }],
	O: SystemSource,
	outcomes: { 200: 'Source' },
	examples: [{ title: 'source', answers: { path: '', lines: 0, content: '' } }]
} satisfies Contract;

/** Clase por extensión: agrupa el mapa por lenguaje. */
const kindOf = (path: string): string => {
	if (path.endsWith('.svelte')) return 'view';
	if (path.endsWith('.css')) return 'style';
	if (path.endsWith('.md')) return 'doc';
	if (path.endsWith('.sh')) return 'script';
	if (path.endsWith('.sql')) return 'sql';
	return 'logic';
};

/** Símbolo exportado `listTree`. */
export const listTree = defineEndpoint(ListTreeContract, (_ctx, c) => {
	localOnly(c);
	const files: TreeEntry[] = [];
	const walk = (dir: string): void => {
		for (const e of readdirSync(dir, { withFileTypes: true })) {
			const p = join(dir, e.name);
			if (e.isDirectory()) {
				if (e.name === 'node_modules') continue;
				walk(p);
			} else if (OK_EXT.some((x) => e.name.endsWith(x))) {
				const rel = p.slice(ROOT.length + 1).split(sep).join('/');
				const text = readFileSync(p, 'utf8');
				const lines = text.split('\n').length;
				// Mapa exacto endpoint→archivo: los path de cada contrato declarado.
				const routes =
					rel.startsWith('backend/src/api/modules/') && text.includes('satisfies Contract')
						? [...text.matchAll(/path:\s*'([^']+)'/g)].map((m) => m[1]!)
						: [];
				files.push({ path: rel, lines, kind: kindOf(rel), routes });
			}
		}
	};
	for (const d of DIRS) walk(join(ROOT, d));
	files.sort((a, b) => (a.path < b.path ? -1 : 1));
	return { files, total: files.length };
});

/** Símbolo exportado `readSource`. */
export const readSource = defineEndpoint(ReadSourceContract, (ctx, c) => {
	localOnly(c);
	const rel = String(ctx.query['path'] ?? '');
	const abs = resolve(ROOT, rel);
	// Jaula: dentro de la raíz, en directorios visibles, con extensión visible.
	if (!abs.startsWith(ROOT + sep)) throw new HTTPException(404);
	const clean = abs.slice(ROOT.length + 1).split(sep).join('/');
	if (!DIRS.some((d) => clean === d || clean.startsWith(d + '/'))) throw new HTTPException(404);
	if (!OK_EXT.some((x) => clean.endsWith(x))) throw new HTTPException(404);
	let content: string;
	try {
		if (statSync(abs).size > 200_000) throw new HTTPException(413, { message: 'Archivo muy grande' });
		content = readFileSync(abs, 'utf8');
	} catch {
		throw new HTTPException(404);
	}
	return { path: clean, lines: content.split('\n').length, content };
});
