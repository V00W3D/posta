// TYPE: Functional
// ROLE: Traductor único de issues de Valibot a español rioplatense.
// RESPONSIBILITY: Convertir los issues en inglés de Valibot al mensaje
// "Datos inválidos: campo: motivo" con campo exacto, sin tocar los mensajes
// propios en español que cada esquema ya declara.
// MAIN OPERATION: issuesToError(issues, etiqueta) devuelve {message, field}.

import { VALIBOT_CODES, type ValibotCode } from './valibotcodes.ts';

/** Forma mínima de un issue de Valibot que el traductor necesita leer. */
export type IssueEntrada = {
	type?: string;
	message?: string;
	expected?: unknown;
	path?: Array<{ key?: unknown }>;
};

/**
 * Dice si el mensaje es el default inglés de Valibot (`Invalid ...`).
 * Los esquemas del proyecto declaran sus mensajes en español; esos se
 * conservan tal cual y solo se traduce lo que Valibot generó solo.
 */
const isDefaultEnglish = (message: string): boolean => message.startsWith('Invalid ');

/**
 * Rellena la plantilla `{e}` con lo esperado (`expected` del issue).
 * Sin esperado, la plantilla queda sin el paréntesis del detalle.
 */
const fillTemplate = (code: ValibotCode, expected: unknown): string => {
	const base = VALIBOT_CODES[code];
	const e = expected === null || expected === undefined ? '' : String(expected);
	if (!e) return base.replace(' {e}', '').replace('{e}', '').trim();
	return base.replace('{e}', e);
};

/**
 * Traduce un issue a su motivo en español.
 * Mensaje propio en español: se respeta. Default inglés: se traduce por tipo.
 * Tipo desconocido: se usa el mensaje original como última red.
 */
/** Símbolo exportado `reasonOf`. */
export const reasonOf = (issue: IssueEntrada): string => {
	const message = issue.message ?? 'valor inválido';
	if (!isDefaultEnglish(message)) return message;
	const type = issue.type ?? '';
	if (type in VALIBOT_CODES) return fillTemplate(type as ValibotCode, issue.expected);
	return message;
};

/**
 * Ruta del issue (`a.0.b`) o la etiqueta cuando el esquema no dice dónde.
 * Es el `field` del envelope para que el cliente ponga el foco en el campo.
 */
export const fieldOfIssue = (issue: IssueEntrada, label: string): string => {
	const ruta = (issue.path ?? [])
		.map((p) => String(p.key ?? ''))
		.filter(Boolean)
		.join('.');
	return ruta || label;
};

/**
 * Junta todos los issues en un solo error (reglas-manejo-de-errores §13:
 * todos a la vez, no uno por vez). Devuelve mensaje y primer campo.
 */
export const issuesToError = (
	issues: IssueEntrada[],
	label: string
): { message: string; field: string } => {
	const detalle = issues
		.map((i) => {
			const ruta = (i.path ?? []).map((p) => String(p.key ?? '')).filter(Boolean).join('.') || label;
			return `${ruta}: ${reasonOf(i)}`;
		})
		.join('; ');
	const field = issues.map((i) => fieldOfIssue(i, label)).find(Boolean) || label;
	return { message: `Datos inválidos: ${detalle}`, field };
};
