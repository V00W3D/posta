// GENERADO por bun scripts/gen.ts contracts — no editar a mano.
// Fuente única: backend/src/contracts/doc.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

import * as v from 'valibot';

/** Single formatted run inside a text block. */
/** Símbolo exportado `Span`. */
export const Span = v.object({
	text: v.string(),
	bold: v.optional(v.boolean()),
	italic: v.optional(v.boolean()),
	color: v.optional(v.pipe(v.string(), v.maxLength(24))),
	size: v.optional(v.pipe(v.number(), v.minValue(10), v.maxValue(48))),
	font: v.optional(v.pipe(v.string(), v.maxLength(48)))
});

/** One document block: id + type + payload. */
/** Símbolo exportado `DocBlock`. */
export const DocBlock = v.variant('type', [
	v.object({ id: v.string(), type: v.literal('heading'), data: v.object({ text: v.string() }) }),
	v.object({ id: v.string(), type: v.literal('subheading'), data: v.object({ text: v.string() }) }),
	v.object({ id: v.string(), type: v.literal('text'), data: v.object({ spans: v.array(Span) }) }),
	v.object({ id: v.string(), type: v.literal('list'), data: v.object({ ordered: v.boolean(), items: v.array(v.string()) }) }),
	v.object({ id: v.string(), type: v.literal('quote'), data: v.object({ text: v.string() }) }),
	v.object({ id: v.string(), type: v.literal('divider'), data: v.object({}) }),
	v.object({ id: v.string(), type: v.literal('table'), data: v.object({ rows: v.array(v.array(v.string())) }) }),
	v.object({ id: v.string(), type: v.literal('image'), data: v.object({ url: v.string(), width: v.optional(v.number()), align: v.optional(v.string()) }) }),
	v.object({ id: v.string(), type: v.literal('video'), data: v.object({ url: v.string(), width: v.optional(v.number()) }) }),
	v.object({ id: v.string(), type: v.literal('file'), data: v.object({ url: v.string(), name: v.optional(v.string()), size: v.optional(v.number()) }) }),
	v.object({ id: v.string(), type: v.literal('audio'), data: v.object({ url: v.string(), seconds: v.optional(v.number()) }) }),
	v.object({ id: v.string(), type: v.literal('date'), data: v.object({ at: v.string(), label: v.optional(v.string()) }) }),
	v.object({ id: v.string(), type: v.literal('place'), data: v.object({ text: v.pipe(v.string(), v.minLength(1), v.maxLength(120)) }) }),
	v.object({
		id: v.string(),
		type: v.literal('item'),
		data: v.object({
			title: v.pipe(v.string(), v.minLength(1), v.maxLength(120)),
			description: v.optional(v.pipe(v.string(), v.maxLength(500))),
			photo: v.optional(v.pipe(v.string(), v.maxLength(2048))),
			file: v.optional(v.object({
				url: v.pipe(v.string(), v.minLength(1), v.maxLength(2048)),
				name: v.optional(v.pipe(v.string(), v.maxLength(120)))
			})),
			fields: v.optional(v.pipe(v.array(v.object({
				key: v.pipe(v.string(), v.minLength(1), v.maxLength(24)),
				value: v.pipe(v.string(), v.minLength(1), v.maxLength(32))
			})), v.maxLength(6))),
			template: v.optional(v.picklist(['mercado', 'eventos'])),
			modo: v.optional(v.picklist(['publico', 'privado']))
		})
	}),
	v.object({
		id: v.string(),
		type: v.literal('poll'),
		data: v.object({
			question: v.pipe(v.string(), v.minLength(1), v.maxLength(280)),
			options: v.pipe(v.array(v.pipe(v.string(), v.minLength(1), v.maxLength(120))), v.minLength(2), v.maxLength(8)),
			multiple: v.optional(v.boolean()),
			correct: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(7))),
			closesAt: v.optional(v.string())
		})
	}),
	v.object({
		id: v.string(),
		type: v.literal('link'),
		data: v.object({
			url: v.pipe(v.string(), v.minLength(1), v.maxLength(2048)),
			title: v.optional(v.pipe(v.string(), v.maxLength(280))),
			image: v.optional(v.pipe(v.string(), v.maxLength(2048))),
			site: v.optional(v.pipe(v.string(), v.maxLength(120))),
			description: v.optional(v.pipe(v.string(), v.maxLength(280)))
		})
	})
]);

/** Full post document: 1 to 64 blocks. */
/** Símbolo exportado `DocInput`. */
export const DocInput = v.pipe(v.array(DocBlock), v.minLength(1), v.maxLength(64));

/** Inferred document type for services. */
/** Símbolo exportado `Doc`. */
export type Doc = v.InferOutput<typeof DocInput>;

/** Plain text of a document, for Laya and search. No markup, no URLs. */
/** Símbolo exportado `extractText`. */
export const extractText = (doc: Doc): string => {
	const parts: string[] = [];
	for (const b of doc) {
		const d = b.data as Record<string, unknown>;
		if (b.type === 'text')
			for (const s of (d['spans'] as v.InferOutput<typeof Span>[])) parts.push(s.text);
		else if (typeof d['text'] === 'string') parts.push(d['text']);
		else if (b.type === 'list') parts.push(...(d['items'] as string[]));
		else if (b.type === 'table')
			for (const r of (d['rows'] as string[][])) parts.push(r.join(' '));
		else if (b.type === 'poll') parts.push(d['question'] as string, ...((d['options'] as string[]) ?? []));
		else if (b.type === 'item') {
			if (typeof d['title'] === 'string') parts.push(d['title']);
			if (typeof d['description'] === 'string') parts.push(d['description']);
			for (const f of ((d['fields'] as { key: string; value: string }[]) ?? []))
				parts.push(`${f.key}: ${f.value}`);
		}
		else if (b.type === 'link' && typeof d['title'] === 'string') parts.push(d['title']);
		else if (b.type === 'date' && typeof d['label'] === 'string') parts.push(d['label']);
	}
	return parts.map((p) => p.trim()).filter(Boolean).join('\n');
};

/** Texto ofrecido (título+descripción, sin pares): lo que la IA lee para inferir la operación (precio/moneda no definen si se vende o se busca). */
/** Símbolo exportado `offerText`. */
export const offerText = (doc: Doc): string => {
	const parts: string[] = [];
	for (const b of doc) {
		const d = b.data as Record<string, unknown>;
		if (b.type === 'text')
			for (const s of (d['spans'] as v.InferOutput<typeof Span>[])) parts.push(s.text);
		else if (typeof d['text'] === 'string') parts.push(d['text']);
		else if (b.type === 'item') {
			if (typeof d['title'] === 'string') parts.push(d['title']);
			if (typeof d['description'] === 'string') parts.push(d['description']);
		}
		else if (b.type === 'poll') parts.push(d['question'] as string);
		else if (b.type === 'link' && typeof d['title'] === 'string') parts.push(d['title']);
	}
	return parts.map((p) => p.trim()).filter(Boolean).join('\n');
};

/** URLs of image blocks, for sale rules and media usage. */
/** Símbolo exportado `imageUrls`. */
export const imageUrls = (doc: Doc): string[] => {
	const out: string[] = [];
	for (const b of doc)
		if (b.type === 'image') {
			const u = (b.data as { url: string }).url;
			if (u.trim()) out.push(u.trim());
		} else if (b.type === 'item') {
			const p = (b.data as { photo?: string }).photo;
			if (p && p.trim()) out.push(p.trim());
		}
	return out;
};

/** URLs of audio blocks, so voice-only posts count as content. */
/** Símbolo exportado `audioUrls`. */
export const audioUrls = (doc: Doc): string[] => {
	const out: string[] = [];
	for (const b of doc)
		if (b.type === 'audio') {
			const u = (b.data as { url: string }).url;
			if (u.trim()) out.push(u.trim());
		}
	return out;
};

// @manual
/** Primera línea de texto: título derivado para tarjetas y lector. */
// Propósito: primera línea del texto para etiquetas; las postas solo-foto
// devuelven '' — los llamadores deben usar shortTitle para UI visible.
export const firstLine = (doc: Doc): string =>
	extractText(doc).split('\n')[0]?.slice(0, 120) ?? '';

/** Título legible para UI/aria, nunca vacío (solo-foto/tabla cae al fallback).
 * @param doc Documento de bloques. @returns Primera línea o el fallback. */
export const shortTitle = (doc: Doc): string => firstLine(doc).trim() || 'esta posta';

/** Tipos inferidos (merge con los schemas homónimos generados). */
export type Span = v.InferOutput<typeof Span>;
export type DocBlock = v.InferOutput<typeof DocBlock>;
