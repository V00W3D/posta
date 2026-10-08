// TYPE: Functional
// ROLE: Generador del mapa de rutas frontend desde los contratos backend.
// RESPONSIBILITY: Extraer path+method de cada *Contract (objeto literal,
// spread de alias o fábrica con path en el call-site) y emitir
// frontend/src/lib/core/rutas.ts con builders tipados por :param.
// MAIN OPERATION: main(check) escribe o verifica drift y sale 1 si deriva.
// USO: bun scripts/gen-client.ts [--check].

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BACKEND = new URL('../backend/src/api/modules/', import.meta.url);
const TARGET = new URL('../frontend/src/lib/core/rutas.ts', import.meta.url);

type Ruta = { name: string; method: string; path: string };

/** Recorta objeto/fábrica balanceado desde el índice de `export const N =`. */
const recorta = (lines: string[], start: number): string => {
	let braces = 0;
	let parens = 0;
	let end = start;
	for (let i = start; i < lines.length; i++) {
		for (const ch of lines[i]) {
			if (ch === '{') braces++;
			else if (ch === '}') braces--;
			else if (ch === '(') parens++;
			else if (ch === ')') parens--;
		}
		if ((braces === 0 && parens === 0 && /;\s*$/.test(lines[i])) || (braces < 0 || parens < 0)) {
			end = i;
			break;
		}
		if (i > start && braces === 0 && parens === 0) {
			end = i;
			break;
		}
		end = i;
	}
	return lines.slice(start, end + 1).join('\n');
};

/** method declarado en el cuerpo de una fábrica (mismo archivo o importada). */
const factoryMethod = async (source: string, fabrica: string, dir: string): Promise<string | null> => {
	const at = source.indexOf(`const ${fabrica} = (`);
	if (at >= 0) {
		const body = source.slice(at, at + 2000);
		const m = body.match(/method: '([A-Z]+)'/);
		if (m) return m[1];
	}
	const imp = source.match(new RegExp(`import \\{[^}]*\\b${fabrica}\\b[^}]*\\} from '([^']+)'`));
	if (!imp || !imp[1].startsWith('./')) return null;
	try {
		const text = await Bun.file(dir + imp[1].slice(2)).text();
		return text.match(/method: '([A-Z]+)'/)?.[1] ?? null;
	} catch {
		return null;
	}
};

/** Extrae las rutas de un archivo de módulo. */
const routesOf = async (source: string, dir: string): Promise<Ruta[]> => {
	const lines = source.split('\n');
	const directas = new Map<string, Ruta>();
	const pendientes: Array<{ name: string; base: string; path: string; method?: string }> = [];
	const llamadas: Ruta[] = [];
	for (let i = 0; i < lines.length; i++) {
		const f = lines[i].match(/^export const (\w+) = \((\w+)(?::[^)]*)?\): Contract => \(\{/);
		if (f) {
			const bloque = recorta(lines, i);
			const path = bloque.match(/path: `([^`]*)`/)?.[1];
			const method = bloque.match(/method: '([A-Z]+)'/)?.[1];
			if (path && method && path.includes(`\${${f[2]}}`)) {
				const kinds = [...new Set([...source.matchAll(new RegExp(`${f[2]}: '([^']*)'`, 'g'))].map((k) => k[1]))];
				for (const kind of kinds)
					llamadas.push({
						name: `${f[1]}_${kind}`,
						method,
						path: path.replace(`\${${f[2]}}`, kind)
					});
			} else console.error(`gen-client: fábrica flecha sin instanciar: ${f[1]}`);
			continue;
		}
		const d = lines[i].match(/Contract:\s*(\w+).*\}\s*=\s*(\w+)\(/);
		if (d && lines[i].includes('Contract:')) {
			const bloque = recorta(lines, i);
			const path = bloque.match(/path: '([^']*)'/)?.[1];
			const method = await factoryMethod(source, d[2], dir);
			if (path && method) llamadas.push({ name: d[1], method, path });
			else console.error(`gen-client: destructuring sin path/method: ${d[1]}`);
			continue;
		}
		const m = lines[i].match(/^export const (\w+Contract) = (\{|(\w+)\('([^']*)'|(\w+)\(\{|(\w+)\($)/);
		if (!m) continue;
		const name = m[1];
		if (m[6]) {
			const bloque = recorta(lines, i);
			const lits = [...bloque.matchAll(/^\s*'([A-Z/][^']*)',?\s*$/gm)].map((l) => l[1]);
			const path = lits[0]?.startsWith('/') ? lits[0] : null;
			const method = lits[1] && /^[A-Z]+$/.test(lits[1]) ? lits[1] : await factoryMethod(source, m[6], dir);
			if (path && method) llamadas.push({ name, method, path });
			else console.error(`gen-client: call multilínea sin path/method: ${name}`);
			continue;
		}
		if (m[5]) {
			const bloque = recorta(lines, i);
			const path = bloque.match(/path: '([^']*)'/)?.[1];
			const method = await factoryMethod(source, m[5], dir);
			if (path && method) llamadas.push({ name, method, path });
			else console.error(`gen-client: fábrica sin path/method: ${name}`);
			continue;
		}
		if (m[3]) {
			const resto = lines[i].slice(lines[i].indexOf(m[3]) + m[3].length + 2);
			const segundo = resto.match(/^\s*'([A-Z]+)'/)?.[1];
			const method = segundo ?? (await factoryMethod(source, m[3], dir));
			if (!method) {
				console.error(`gen-client: fábrica sin method: ${m[3]} (${name})`);
				continue;
			}
			llamadas.push({ name, method, path: m[4] });
			continue;
		}
		const bloque = recorta(lines, i);
		const path = bloque.match(/path: '([^']*)'/)?.[1];
		const method = bloque.match(/method: '([A-Z]+)'/)?.[1];
		const spread = bloque.match(/\.\.\.(\w+Contract)/)?.[1];
		if (path && method) directas.set(name, { name, method, path });
		else if (spread) pendientes.push({ name, base: spread, path: path ?? '', method });
		else console.error(`gen-client: contrato sin path/method: ${name}`);
	}
	const out = [...directas.values(), ...llamadas];
	for (const p of pendientes) {
		const base = directas.get(p.base) ?? llamadas.find((l) => l.name === p.base);
		if (!base) {
			console.error(`gen-client: base no hallada: ${p.base} (${p.name})`);
			continue;
		}
		out.push({ name: p.name, method: p.method ?? base.method, path: p.path || base.path });
	}
	return out;
};

/** Wire params en español → name inglés del builder (la ruta conserva el wire). */
const PARAM_EN: Record<string, string> = {
	'categoria': 'category',
	'clave': 'key',
	'conversacion': 'conversation',
	'familia': 'family',
	'mensaje': 'message',
	'mensajeId': 'messageId'
};

/** Nombres ingleses para los builders de vínculo (el kind wire sigue en español). */
const BOND_EN: Record<string, string> = { 'amistad': 'Friend', 'mejor': 'Best', 'pareja': 'Partner' };

const builder = (r: Ruta): string => {
	const params = [
		...[...r.path.matchAll(/:([A-Za-z_]+)/g)].map((m) => m[1]),
		...[...r.path.matchAll(/\$\{([A-Za-z_]+)\}/g)].map((m) => m[1])
	];
	const base = r.name.replace(/Contract$/, '');
	const bond = base.match(new RegExp('^(bondAskContract|bondDropContract)_(' + Object.keys(BOND_EN).join('|') + ')$'));
	const n = bond ? (bond[1] === 'bondAskContract' ? 'BondAsk' : 'BondDrop') + BOND_EN[bond[2]] : base;
	const tpl = r.path
		.replace(/:([A-Za-z_]+)/g, (_, x: string) => `\${enc(p.${PARAM_EN[x] ?? x})}`)
		.replace(/\$\{([A-Za-z_]+)\}/g, (_, x: string) => `\${enc(p.${PARAM_EN[x] ?? x})}`);
	const firma = params.length === 0 ? '() ' : `(p: { ${params.map((x) => `${PARAM_EN[x] ?? x}: string | number`).join('; ')} }) `;
	return `\t${n}: { method: '${r.method}' as const, path: ${firma}=> \`${tpl}\` },`;
};

/**
 * Genera (o verifica) el mapa de rutas.
 * @param check si es true, solo informa drift y sale 1.
 * @returns true si todo está al día (o se escribió sin check).
 */
export const main = async (check: boolean): Promise<boolean> => {
	const rutas: Ruta[] = [];
	const base = fileURLToPath(BACKEND);
	const fuentes: string[] = [];
	const apila = (dir: string): void => {
		for (const e of readdirSync(dir, { withFileTypes: true })) {
			if (e.isDirectory()) apila(`${dir}/${e.name}`);
			else if (e.name.endsWith('.ts')) fuentes.push(`${dir}/${e.name}`);
		}
	};
	apila(base);
	fuentes.sort();
	for (const f of fuentes) {
		const source = await Bun.file(f).text();
		rutas.push(...(await routesOf(source, f.slice(0, f.lastIndexOf('/') + 1))));
	}
	rutas.sort((a, b) => (a.name < b.name ? -1 : 1));
	const next = `// GENERADO por bun scripts/gen-client.ts — no editar a mano.\n// Fuente única: path+method de cada *Contract del backend.\n// Los :param se escapan con encodeURIComponent en el builder.\n\nconst enc = (v: string | number): string => encodeURIComponent(String(v));\n\n/** Mapa de rutas: una entrada por contrato, con su método y builder. */\nexport const Rutas = {\n${rutas.map(builder).join('\n')}\n} as const;\n`;
	const current = await Bun.file(TARGET).text().catch(() => '');
	if (next !== current) {
		if (check) {
			console.error('gen-client: drift en core/rutas.ts');
			return false;
		}
		await Bun.write(TARGET, next);
	}
	if (!check) console.log(`gen-client: ${rutas.length} rutas al día`);
	return true;
};

const check = process.argv.includes('--check');
main(check).then((ok) => {
	if (!ok) process.exit(1);
});
