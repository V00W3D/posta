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

/** Símbolo exportado `mergeTags`. Concepto, LLM y claves, en ese orden, sin repetir. */
export const mergeTags = (llm: string[], text: string, max: number): string[] => {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const t of [...expandConcepts(text), ...llm, ...extractKeywords(text, max, conceptTokens(text))]) {
		if (out.length >= max || !isNewTag(seen, t)) continue;
		seen.add(t);
		out.push(t);
	}
	return out;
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
				prompt:
					`Publicación: ${excerpt}\nRespondé SOLO con un array JSON de 2 a 5 etiquetas cortas en español que describan el producto o tema, en minúsculas, sin repetir:\n[`,
				grammar: GRAMMAR,
				n_predict: 60,
				temperature: 0.7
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
