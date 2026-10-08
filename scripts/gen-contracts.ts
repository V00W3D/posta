// TYPE: Functional
// ROLE: Generador de contratos frontend from el backend (source única).
// RESPONSIBILITY: Extraer blocks marcados `// @gen <file>` del backend y
// emitir los espejos frontend. Lo no marcado vive solo en su lado.
// MAIN OPERATION: extraeBloque recorta JSDoc+export por símbolo; main escribe
// cada target como header + blocks generados + cola `// @manual` preservada.
// USO: bun scripts/gen-contracts.ts [--check] (check falla si hay drift).

const BACKEND = new URL('../backend/src/contracts/', import.meta.url);
const FRONTEND = new URL('../frontend/src/lib/', import.meta.url);

type Target = { file: string; symbols: string[] };

/** Qué símbolos viajan a cada espejo frontend (relativo a frontend/src/lib/). */
const PLAN: Target[] = [
	{ file: 'contracts/limits.ts', symbols: ['POST_LIMITS', 'MESSAGE_LIMITS', 'ACCOUNT_LIMITS', 'ATTRIBUTE_LIMITS', 'GROUP_LIMITS', 'CATEGORY_LIMITS', 'REPORT_LIMITS', 'MODERATION_LIMITS'] },
	{ file: 'contracts/verbs.ts', symbols: ['RESPONSE_TYPES', 'ResponseType', 'VERB_LABELS', 'VERBS_BY_CATEGORY', 'verbsOf', 'isCategoryVerb', 'isResponseType', 'isResponseAmount'] },
	{ file: 'contracts/schemas.ts', symbols: ['UsernameSchema', 'EmailSchema', 'STRONG_KEY', 'PasswordSchema', 'PHONE_RE', 'PHONE_MSG', 'OWN_MEDIA_RE', 'PhoneValueSchema', 'BioSchema', 'isHttpUrl', 'PhotoUrlSchema', 'Attribute', 'AttributeKeySchema', 'AttributeValueSchema', 'normalizeAttributeKey', 'checkAttributeSet', 'checkBio', 'checkPhoto', 'PriceIssue', 'priceIssue'] },
	{ file: 'contracts/errors.ts', symbols: ['FieldError', 'FIELD_MARK', 'fieldError', 'isFieldError'] },
	{ file: 'contracts/doc.ts', symbols: ['Span', 'DocBlock', 'DocInput', 'Doc', 'extractText', 'imageUrls', 'audioUrls'] },
	{ file: 'contracts/enums.ts', symbols: ['REPORT_REASON', 'ReportReason'] },
	{ file: 'contracts/reacciones.ts', symbols: ['REACTION_EMOJIS', 'ReactionEmoji', 'isReactionEmoji'] },
	{ file: 'contracts/settings.ts', symbols: ['MESSAGES_FROM', 'MessagesFrom', 'DEFAULT_VISIBILITY', 'DefaultVisibility', 'NOTICE_KEYS', 'NoticeKey', 'Settings', 'SETTINGS_DEFAULT'] },
	{ file: 'contracts/currencies.ts', symbols: ['CURRENCIES'] },
	{ file: 'contracts/visibility.ts', symbols: ['POST_VISIBILITY_LEVELS', 'PostVisibilityLevel'] },
];

/** Origen backend de cada espejo (los límites/errores viven en otro file). */
const SOURCE_OF: Record<string, string> = {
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
const IMPORTS: Record<string, string> = {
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
export const extraeBloque = (source: string, name: string): string | null => {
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

const HEADER = (origin: string) =>
	`// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.\n// Fuente única: backend/src/contracts/${origin} (blocks marcados para espejo).\n// Lo propio del frontend vive abajo, tras // @manual.\n`;

/**
 * Genera (o verifica) todos los espejos del PLAN.
 * @param check si es true, solo informa drift y sale 1.
 * @returns true si todo está al día (o se escribió sin check).
 */
export const main = async (check: boolean): Promise<boolean> => {
	let alDia = true;
	for (const { file, symbols } of PLAN) {
		const source = await Bun.file(new URL(SOURCE_OF[file], BACKEND)).text();
		const blocks: string[] = [];
		for (const s of symbols) {
			const b = extraeBloque(source, s);
			if (!b) { console.error(`gen-contracts: ${s} no hallado en ${SOURCE_OF[file]}`); alDia = false; continue; }
			blocks.push(b);
		}
		const target = new URL(file, FRONTEND);
		const current = await Bun.file(target).text().catch(() => '');
		const marker = '\n// @manual\n';
		const customTail = current.includes(marker)
			? '// @manual\n' + current.slice(current.indexOf(marker) + marker.length)
			: '// @manual\n';
		const imp = IMPORTS[file] ?? '';
		const next = `${HEADER(SOURCE_OF[file])}\n${imp ? imp + '\n\n' : ''}${blocks.join('\n\n')}\n\n${customTail}`;
		if (next !== current) {
			if (check) { console.error(`gen-contracts: drift en ${file}`); alDia = false; }
			else await Bun.write(target, next);
		}
	}
	if (!check) console.log('gen-contracts: espejos al día');
	return alDia;
};

const check = process.argv.includes('--check');
main(check).then((ok) => {
	if (!ok) process.exit(1);
});
