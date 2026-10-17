// TAG-01: etiquetas automáticas vía clasificador de texto (llama-server + Dolphin 3B).
// RESPONSIBILITY: pedir 2-5 etiquetas en español, normalize y devolver sin repetir.
// Si el servicio IA no responde, devuelve [] y la publicación sigue sin etiquetas.

/** Símbolo exportado `TaggerEnv`. URL del servidor de etiquetas. */
export const taggerUrl = (): string => process.env['TAGS_URL'] ?? 'http://127.0.0.1:8089';

import { TAG_LIMITS } from '../../../contracts/limites.ts';
import { conceptTokens, expandConcepts } from './concepts.ts';
import { extractKeywords, isNewTag } from './keywords.ts';

const GRAMMAR =
	'root ::= "[" ws tag ("," ws tag){0,4} "]"\n' +
	'tag ::= "\\"" tagchar{1,30} "\\""\n' +
	'tagchar ::= [a-z0-9áéíóúñü ]\n' +
	'ws ::= " "*';

/** Símbolo exportado `cleanTags`. Minúsculas, espacios simples, sin repetir, máx 5. */
export const cleanTags = (raw: unknown): string[] => {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<string>();
	for (const c of raw) {
		if (typeof c !== 'string') continue;
		const t = c.toLowerCase().replace(/\s+/g, ' ').trim();
		if (t.length < TAG_LIMITS.largo.min || t.length > TAG_LIMITS.largo.max || !isNewTag(seen, t)) continue;
		seen.add(t);
		if (seen.size >= TAG_LIMITS.perPost) break;
	}
	return [...seen];
};

/** Símbolo exportado `mergeTags`. La IA arma; concepto y claves solo rellenan, sin repetir. */
export const mergeTags = (llm: string[], text: string, max: number): string[] => {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const t of [...llm, ...expandConcepts(text), ...extractKeywords(text, max, conceptTokens(text))]) {
		if (out.length >= max || !isNewTag(seen, t)) continue;
		seen.add(t);
		out.push(t);
	}
	return out;
};

const FEWSHOT =
	'Etiquetá con el producto, sus sinónimos, su categoría general y sus materiales. Respondé SOLO el array JSON:\n' +
	'Publicación: vendo bicicleta BMX todo terreno de titanio\n' +
	'["bicicleta", "bici", "vehículo", "2 ruedas", "bmx", "titanio", "metal", "todo terreno"]\n' +
	'Publicación: vendo placa de video RX 550 4GB usada en buen estado\n' +
	'["placa de video", "gpu", "hardware", "rx 550", "radeon", "usada"]\n';
/** Operaciones del mercado (espejo del filtro del feed). */
/** Símbolo exportado `OPERATIONS`. */
export const OPERATIONS = ['compra', 'venta', 'permuta', 'servicio', 'trabajo'] as const;

const OP_GRAMMAR =
	'root ::= ("compra" | "venta" | "permuta" | "servicio" | "trabajo")\n';

const FEWSHOT_OP =
	'Leé la publicación y respondé SOLO con una operación (compra, venta, permuta, servicio o trabajo). Vale describir sin verbo: lo que se ofrece se vende. Precio, moneda o cantidad no definen la operación (el que vende también pone precio). Si dudás, venta.\n' +
	'Publicación: vendo bicicleta BMX de titanio\nventa\n' +
	'Publicación: Bicicleta playera rodado 26, poco uso, anda perfecto\nventa\n' +
	'Publicación: Busco bicicleta para mi hijo, rodado 20\ncompra\n' +
	'Publicación: Compro heladera usada que ande bien\ncompra\n' +
	'Publicación: Permuto play 4 por bici o vendo\npermuta\n' +
	'Publicación: Cambio celular por tablet\npermuta\n' +
	'Publicación: Hago arreglos de bicicletas a domicilio\nservicio\n' +
	'Publicación: Busco trabajo de cadete con moto propia\ntrabajo\n' +
	'Publicación: Cosas de casa, preguntar\nventa\n';

/** Símbolo exportado `suggestOperation`. Infiere la operación del mercado desde el texto (nunca lanza: duda o caída = venta). */
export const suggestOperation = async (text: string): Promise<string> => {
	const excerpt = text.replace(/\s+/g, ' ').trim().slice(0, 500);
	if (excerpt.length < 3) return 'venta';
	try {
		const res = await fetch(`${taggerUrl()}/completion`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				prompt: `${FEWSHOT_OP}Publicación: ${excerpt}\n`,
				grammar: OP_GRAMMAR,
				n_predict: 10,
				temperature: 0
			}),
			signal: AbortSignal.timeout(90000)
		});
		if (!res.ok) return 'venta';
		const data = (await res.json()) as { content?: string };
		const op = (data.content ?? '').trim().toLowerCase().split(/[^a-z]/)[0] ?? '';
		return (OPERATIONS as readonly string[]).includes(op) ? op : 'venta';
	} catch {
		return 'venta';
	}
};
/** Símbolo exportado `suggestTags`. Wrapper único con red: nunca lanza. */
export const suggestTags = async (text: string): Promise<string[]> => {
	const excerpt = text.replace(/\s+/g, ' ').trim().slice(0, 500);
	if (excerpt.length < 3) return [];
	try {
		const res = await fetch(`${taggerUrl()}/completion`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				prompt: `${FEWSHOT}Publicación: ${excerpt}\n[`, 
				grammar: GRAMMAR,
				n_predict: 120,
				temperature: 0.5
			}),
			signal: AbortSignal.timeout(90000)
		});
		if (!res.ok) return [];
		const data = (await res.json()) as { content?: string };
		const rawText = (data.content ?? '').trim();
		const parsed: unknown = JSON.parse(rawText.startsWith('[') ? rawText : `[${rawText}`);
		return mergeTags(cleanTags(parsed), excerpt, TAG_LIMITS.perPost);
	} catch {
		return extractKeywords(excerpt, TAG_LIMITS.perPost);
	}
};
