// TYPE: Functional
// ROLE: Generadores de código único del repo (antes 3 scripts sueltos).
// RESPONSIBILITY: Generar o verificar espejos de contratos (contracts) y el
//   mapa de rutas frontend (client), más el chequeo de ejemplos (F-CONTRACT).
//   Uso: bun scripts/gen.ts <client|contracts|ejemplos> [--check].
// DEFINES: nada (solo uso CLI).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ── contracts (antes check-contracts.ts) ──

const ROOT_CON = new URL('../backend/src/api/modules/', import.meta.url).pathname;
const DEF_CON = [
	'Datos inválidos',
	'Sin sesión',
	'Sin permiso',
	'No encontrado',
	'Duplicada',
	'Idempotency-Key reusada con otro contenido',
	'Cupo agotado'
];

const cmdContracts = async (): Promise<void> => {
const filesCon: string[] = [];
const walkCon = (d: string): void => {
	for (const e of readdirSync(d, { withFileTypes: true })) {
		const p = join(d, e.name);
		if (e.isDirectory()) walkCon(p);
		else if (e.name.endsWith('.ts')) filesCon.push(p);
	}
};
walkCon(ROOT_CON);

let fallosCon = 0;
for (const f of filesCon) {
	const t = readFileSync(f, 'utf8');
	// Solo bloques outcomes: los throw explícitos en servicios son voz propia, legítima.
	const bloques = [...t.matchAll(/outcomes:\s*\{([^}]*)\}/gs)].map((m) => m[1] as string);
	for (const b of bloques) {
		for (const m of DEF_CON) {
			const re = new RegExp(`:\\s*'${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`);
			if (re.test(b)) {
				console.log(`DEFAULT-REDECLARADO ${f}: '${m}'`);
				fallosCon++;
			}
		}
	}
	if (/idempotent:\s*true/.test(t)) {
		console.log(`IDEMPOTENT-RESIDUO ${f}`);
		fallosCon++;
	}
	if (/code: \d+/.test(t)) {
		console.log(`EXAMPLES-CODE ${f}`);
		fallosCon++;
	}
}
if (fallosCon > 0) {
	console.log(`\nF-CONTRACT ROJO: ${fallosCon} violaciones`);
	process.exit(1);
}
console.log('F-CONTRACT OK');
};

// ── gen-contracts (antes gen-contracts.ts) ──
const BACKEND_MIRROR = new URL('../backend/src/contracts/', import.meta.url);
const FRONTEND_MIRROR = new URL('../frontend/src/lib/', import.meta.url);

type TargetMirror = { file: string; symbols: string[] };

/** Qué símbolos viajan a cada espejo frontend (relativo a frontend/src/lib/). */
const PLAN_MIRROR: TargetMirror[] = [
	{ file: 'contracts/limits.ts', symbols: ['POST_LIMITS', 'MESSAGE_LIMITS', 'ACCOUNT_LIMITS', 'ATTRIBUTE_LIMITS', 'GROUP_LIMITS', 'REPORT_LIMITS', 'MODERATION_LIMITS'] },
	{ file: 'contracts/verbs.ts', symbols: ['RESPONSE_TYPES', 'ResponseType', 'VERB_LABELS', 'VERBS_BY_CANAL', 'verbsOf', 'isCanalVerb', 'isResponseType', 'isResponseAmount'] },
	{ file: 'contracts/schemas.ts', symbols: ['UsernameSchema', 'EmailSchema', 'STRONG_KEY', 'PasswordSchema', 'PHONE_RE', 'PHONE_MSG', 'OWN_MEDIA_RE', 'PhoneValueSchema', 'BioSchema', 'isHttpUrl', 'PhotoUrlSchema', 'Attribute', 'AttributeKeySchema', 'AttributeValueSchema', 'normalizeAttributeKey', 'checkAttributeSet', 'checkBio', 'checkPhoto', 'PriceIssue', 'priceIssue'] },
	{ file: 'contracts/errors.ts', symbols: ['FieldError', 'FIELD_MARK', 'fieldError', 'isFieldError'] },
	{ file: 'contracts/doc.ts', symbols: ['Span', 'DocBlock', 'DocInput', 'Doc', 'extractText', 'offerText', 'imageUrls', 'audioUrls'] },
	{ file: 'contracts/enums.ts', symbols: ['REPORT_REASON', 'ReportReason'] },
	{ file: 'contracts/reacciones.ts', symbols: ['REACTION_EMOJIS', 'ReactionEmoji', 'isReactionEmoji'] },
	{ file: 'contracts/settings.ts', symbols: ['MESSAGES_FROM', 'MessagesFrom', 'DEFAULT_VISIBILITY', 'DefaultVisibility', 'NOTICE_KEYS', 'NoticeKey', 'Settings', 'SETTINGS_DEFAULT'] },
	{ file: 'contracts/currencies.ts', symbols: ['CURRENCIES'] },
	{ file: 'contracts/visibility.ts', symbols: ['POST_VISIBILITY_LEVELS', 'PostVisibilityLevel'] },
];

/** Origen backend de cada espejo (los límites/errores viven en otro file). */
const SOURCE_OF_MIRROR: Record<string, string> = {
	'contracts/limits.ts': 'limites.ts',
	'contracts/verbs.ts': 'verbos.ts',
	'contracts/schemas.ts': 'esquemas.ts',
	'contracts/errors.ts': 'esquemas.ts',
	'contracts/doc.ts': 'doc.ts',
	'contracts/enums.ts': 'enums.ts',
	'contracts/reacciones.ts': 'reacciones.ts',
	'contracts/settings.ts': 'ajustes.ts',
	'contracts/currencies.ts': 'post.ts',
	'contracts/visibility.ts': 'post.ts',
};

/** Imports que necesita cada espejo para sus blocks generados. */
const IMPORTS_MIRROR: Record<string, string> = {
	'contracts/limits.ts': `import type {} from 'valibot';`,
	'contracts/verbs.ts': ``,
	'contracts/schemas.ts': `import * as v from 'valibot';\nimport { ACCOUNT_LIMITS, ATTRIBUTE_LIMITS } from './limits.ts';\nimport { fieldError } from './errors.ts';`,
	'contracts/errors.ts': ``,
	'contracts/doc.ts': `import * as v from 'valibot';`,
	'contracts/enums.ts': ``,
	'contracts/reacciones.ts': ``,
};

/**
 * Recorta el bloque de un símbolo: JSDoc contiguo + statement con balanceo.
 * @param source texto del file backend.
 * @param name símbolo a extraer.
 * @returns el bloque o null si no se halla.
 */
const extraeBloqueMirror = (source: string, name: string): string | null => {
	const lines = source.split('\n');
	const start = lines.findIndex((l) =>
		new RegExp(`^export (const|type|function) ${name}\\b`).test(l));
	if (start < 0) return null;
	let from = start;
	while (from - 1 >= 0 && /^\s*(\*|\/\*\*|\/\/)/.test(lines[from - 1])) from--;
	// Fin: el cuerpo lo marcan solo las braces; () [] de tipos se ignoran.
	let braces = 0;
	let opened = false;
	let end = start;
	for (let i = start; i < lines.length; i++) {
		for (const ch of lines[i]) {
			if (ch === '{') { braces++; opened = true; }
			else if (ch === '}') braces--;
		}
		const closing = /;\s*(\/\/.*)?$/.test(lines[i]) || /^\s*\}\s*(\/\/.*)?$/.test(lines[i]);
		if (braces <= 0 && closing) { end = i; break; }
	}
	return lines.slice(from, end + 1).join('\n');
};

const HEADER_MIRROR = (origin: string) =>
	`// GENERADO por bun scripts/gen.ts contracts — no editar a mano.\n// Fuente única: backend/src/contracts/${origin} (blocks marcados para espejo).\n// Lo propio del frontend vive abajo, tras // @manual.\n`;

/**
 * Genera (o verifica) todos los espejos del PLAN_MIRROR.
 * @param check si es true, solo informa drift y sale 1.
 * @returns true si todo está al día (o se escribió sin check).
 */
const genMirrors = async (check: boolean): Promise<boolean> => {
	let alDia = true;
	for (const { file, symbols } of PLAN_MIRROR) {
		const source = await Bun.file(new URL(SOURCE_OF_MIRROR[file], BACKEND_MIRROR)).text();
		const blocks: string[] = [];
		for (const s of symbols) {
			const b = extraeBloqueMirror(source, s);
			if (!b) { console.error(`gen-contracts: ${s} no hallado en ${SOURCE_OF_MIRROR[file]}`); alDia = false; continue; }
			blocks.push(b);
		}
		const target = new URL(file, FRONTEND_MIRROR);
		const current = await Bun.file(target).text().catch(() => '');
		const marker = '\n// @manual\n';
		const customTail = current.includes(marker)
			? '// @manual\n' + current.slice(current.indexOf(marker) + marker.length)
			: '// @manual\n';
		const imp = IMPORTS_MIRROR[file] ?? '';
		const next = `${HEADER_MIRROR(SOURCE_OF_MIRROR[file])}\n${imp ? imp + '\n\n' : ''}${blocks.join('\n\n')}\n\n${customTail}`;
		if (next !== current) {
			if (check) { console.error(`gen-contracts: drift en ${file}`); alDia = false; }
			else await Bun.write(target, next);
		}
	}
	if (!check) console.log('gen-contracts: espejos al día');
	return alDia;
};

// ── gen-client (antes gen-client.ts) ──

const BACKEND_RUTAS = new URL('../backend/src/api/modules/', import.meta.url);
const TARGET_RUTAS = new URL('../frontend/src/lib/nucleo/rutas.ts', import.meta.url);

type RutaCli = { name: string; method: string; path: string };

/** Recorta objeto/fábrica balanceado desde el índice de `export const N =`. */
const recortaCli = (lines: string[], start: number): string => {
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
const factoryMethodCli = async (source: string, fabrica: string, dir: string): Promise<string | null> => {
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
const routesOfCli = async (source: string, dir: string): Promise<RutaCli[]> => {
	const lines = source.split('\n');
	const directas = new Map<string, RutaCli>();
	const pendientes: Array<{ name: string; base: string; path: string; method?: string }> = [];
	const llamadas: RutaCli[] = [];
	for (let i = 0; i < lines.length; i++) {
		const f = lines[i].match(/^export const (\w+) = \((\w+)(?::[^)]*)?\): Contract => \(\{/);
		if (f) {
			const bloque = recortaCli(lines, i);
			const path = bloque.match(/path: `([^`]*)`/)?.[1];
			const method = bloque.match(/method: '([A-Z]+)'/)?.[1];
			if (path && method && path.includes(`\${${f[2]}}`)) {
				// Los kinds viven en el arreglo KINDS del recurso, no en todo el archivo
				// (un `kind: 'offset'` de paginación no es un kind de fábrica).
				const kindRx = new RegExp(`${f[2]}: '([^']*)'`);
				const arrAt = lines.findIndex((l, idx) => /^const [A-Z_]+(:[^=]*)? = \[/.test(l) && kindRx.test(lines.slice(idx, idx + 12).join('\n')));
				const scope = arrAt >= 0 ? lines.slice(arrAt, arrAt + 12).join('\n') : source;
				const kinds = [...new Set([...scope.matchAll(new RegExp(`${f[2]}: '([^']*)'`, 'g'))].map((k) => k[1]))];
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
			const bloque = recortaCli(lines, i);
			const path = bloque.match(/path: '([^']*)'/)?.[1];
			const method = await factoryMethodCli(source, d[2], dir);
			if (path && method) llamadas.push({ name: d[1], method, path });
			else console.error(`gen-client: destructuring sin path/method: ${d[1]}`);
			continue;
		}
		const m = lines[i].match(/^export const (\w+Contract) = (\{|(\w+)\('([^']*)'|(\w+)\(\{|(\w+)\($)/);
		if (!m) continue;
		const name = m[1];
		if (m[6]) {
			const bloque = recortaCli(lines, i);
			const lits = [...bloque.matchAll(/^\s*'([A-Z/][^']*)',?\s*$/gm)].map((l) => l[1]);
			const path = lits[0]?.startsWith('/') ? lits[0] : null;
			const method = lits[1] && /^[A-Z]+$/.test(lits[1]) ? lits[1] : await factoryMethodCli(source, m[6], dir);
			if (path && method) llamadas.push({ name, method, path });
			else console.error(`gen-client: call multilínea sin path/method: ${name}`);
			continue;
		}
		if (m[5]) {
			const bloque = recortaCli(lines, i);
			const path = bloque.match(/path: '([^']*)'/)?.[1];
			const method = await factoryMethodCli(source, m[5], dir);
			if (path && method) llamadas.push({ name, method, path });
			else console.error(`gen-client: fábrica sin path/method: ${name}`);
			continue;
		}
		if (m[3]) {
			const resto = lines[i].slice(lines[i].indexOf(m[3]) + m[3].length + 2);
			const segundo = resto.match(/^\s*'([A-Z]+)'/)?.[1];
			const method = segundo ?? (await factoryMethodCli(source, m[3], dir));
			if (!method) {
				console.error(`gen-client: fábrica sin method: ${m[3]} (${name})`);
				continue;
			}
			llamadas.push({ name, method, path: m[4] });
			continue;
		}
		const bloque = recortaCli(lines, i);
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

/** Wire params en español → name inglés del builderCli (la ruta conserva el wire). */
const PARAM_EN_CLI: Record<string, string> = {
	'categoria': 'category',
	'clave': 'key',
	'conversacion': 'conversation',
	'familia': 'family',
	'mensaje': 'message',
	'mensajeId': 'messageId'
};

/** Nombres ingleses para los builders de vínculo (el kind wire sigue en español). */
const BOND_EN_CLI: Record<string, string> = { 'amistad': 'Friend', 'mejor': 'Best', 'pareja': 'Partner' };

const builderCli = (r: RutaCli): string => {
	const params = [
		...[...r.path.matchAll(/:([A-Za-z_]+)/g)].map((m) => m[1]),
		...[...r.path.matchAll(/\$\{([A-Za-z_]+)\}/g)].map((m) => m[1])
	];
	const base = r.name.replace(/Contract$/, '');
	const bond = base.match(new RegExp('^(bondAskContract|bondDropContract)_(' + Object.keys(BOND_EN_CLI).join('|') + ')$'));
	const n = bond ? (bond[1] === 'bondAskContract' ? 'BondAsk' : 'BondDrop') + BOND_EN_CLI[bond[2]] : base;
	const tpl = r.path
		.replace(/:([A-Za-z_]+)/g, (_, x: string) => `\${enc(p.${PARAM_EN_CLI[x] ?? x})}`)
		.replace(/\$\{([A-Za-z_]+)\}/g, (_, x: string) => `\${enc(p.${PARAM_EN_CLI[x] ?? x})}`);
	const firma = params.length === 0 ? '() ' : `(p: { ${params.map((x) => `${PARAM_EN_CLI[x] ?? x}: string | number`).join('; ')} }) `;
	return `\t${n}: { method: '${r.method}' as const, path: ${firma}=> \`${tpl}\` },`;
};

/**
 * Genera (o verifica) el mapa de rutas.
 * @param check si es true, solo informa drift y sale 1.
 * @returns true si todo está al día (o se escribió sin check).
 */
const genRutas = async (check: boolean): Promise<boolean> => {
	const rutas: RutaCli[] = [];
	const base = fileURLToPath(BACKEND_RUTAS);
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
		rutas.push(...(await routesOfCli(source, f.slice(0, f.lastIndexOf('/') + 1))));
	}
	rutas.sort((a, b) => (a.name < b.name ? -1 : 1));
	const next = `// GENERADO por bun scripts/gen.ts client — no editar a mano.\n// Fuente única: path+method de cada *Contract del backend.\n// Los :param se escapan con encodeURIComponent en el builderCli.\n\nconst enc = (v: string | number): string => encodeURIComponent(String(v));\n\n/** Mapa de rutas: una entrada por contrato, con su método y builderCli. */\nexport const Rutas = {\n${rutas.map(builderCli).join('\n')}\n} as const;\n`;
	const current = await Bun.file(TARGET_RUTAS).text().catch(() => '');
	if (next !== current) {
		if (check) {
			console.error('gen-client: drift en core/rutas.ts');
			return false;
		}
		await Bun.write(TARGET_RUTAS, next);
	}
	if (!check) console.log(`gen-client: ${rutas.length} rutas al día`);
	return true;
};

/** Subcomandos disponibles. */
const sub = Bun.argv[2];
const check = Bun.argv.includes('--check');
if (sub === 'client') {
	const ok = await genRutas(check);
	if (!ok) process.exit(1);
} else if (sub === 'contracts') {
	const ok = await genMirrors(check);
	if (!ok) process.exit(1);
} else if (sub === 'ejemplos') {
	await cmdContracts();
} else {
	console.error('uso: bun scripts/gen.ts <client|contracts|ejemplos> [--check]');
	process.exit(1);
}
