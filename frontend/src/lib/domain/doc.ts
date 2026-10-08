// TYPE: Functional
// ROLE: Documento de la posta (pieza 1 del creador): tipos espejo del contrato.
// RESPONSIBILITY: Declarar bloques y texto plano para previews (feed, lector).
// MAIN OPERATION: extractText aplana el doc; imageUrls saca las fotos.

/** Tramo con formato dentro de un bloque de texto. */
export type Span = {
	text: string;
	bold?: boolean;
	italic?: boolean;
	color?: string;
	size?: number;
	font?: string;
};

/** Bloque tipado del documento (pieza 1 del creador). */
export type DocBlock =
	| { id: string; type: 'heading'; data: { text: string } }
	| { id: string; type: 'subheading'; data: { text: string } }
	| { id: string; type: 'text'; data: { spans: Span[] } }
	| { id: string; type: 'list'; data: { ordered: boolean; items: string[] } }
	| { id: string; type: 'quote'; data: { text: string } }
	| { id: string; type: 'divider'; data: Record<string, never> }
	| { id: string; type: 'table'; data: { rows: string[][] } }
	| { id: string; type: 'image'; data: { url: string; width?: number; align?: string } }
	| { id: string; type: 'video'; data: { url: string; width?: number } }
	| { id: string; type: 'file'; data: { url: string; name?: string; size?: number } }
	| { id: string; type: 'audio'; data: { url: string; seconds?: number } }
	| { id: string; type: 'date'; data: { at: string; label?: string } }
	| { id: string; type: 'item'; data: { title: string; description?: string; photo?: string; file?: { url: string; name?: string }; fields?: { key: string; value: string }[] } }
	| { id: string; type: 'poll'; data: { question: string; options: string[]; multiple?: boolean; correct?: number; closesAt?: string } }
	| { id: string; type: 'link'; data: { url: string; title?: string; image?: string; site?: string; description?: string } };

/** Texto plano del doc para previews y Laya: sin marcas ni URLs. */
/** Símbolo exportado `extractText`. */
export const extractText = (doc: DocBlock[]): string => {
	const parts: string[] = [];
	for (const b of doc) {
		const d = b.data as Record<string, unknown>;
		if (b.type === 'text') for (const s of (d['spans'] as Span[])) parts.push(s.text);
		else if (typeof d['text'] === 'string') parts.push(d['text']);
		else if (b.type === 'list') parts.push(...(d['items'] as string[]));
		else if (b.type === 'table') for (const r of (d['rows'] as string[][])) parts.push(r.join(' '));
		else if (b.type === 'poll') parts.push(d['question'] as string, ...((d['options'] as string[]) ?? []));
		else if (b.type === 'item') {
			if (typeof d['title'] === 'string') parts.push(d['title']);
			if (typeof d['description'] === 'string') parts.push(d['description']);
			for (const f of ((d['fields'] as { key: string; value: string }[]) ?? []))
				parts.push(`${f.key}: ${f.value}`);
		} else if (b.type === 'link' && typeof d['title'] === 'string') parts.push(d['title']);
		else if (b.type === 'date' && typeof d['label'] === 'string') parts.push(d['label']);
	}
	return parts.map((p) => p.trim()).filter(Boolean).join('\n');
};

/** URLs de bloques de imagen, en orden (vacío si el doc no trae fotos). */
/** Símbolo exportado `imageUrls`. */
export const imageUrls = (doc: DocBlock[]): string[] => {
	const out: string[] = [];
	for (const b of doc)
		if (b.type === 'image') {
			const u = (b.data as { url: string }).url;
			if (u.trim()) out.push(u.trim());
		}
	return out;
};

/** URLs de bloques de audio, en orden (vacío si el doc no trae audio). */
/** Símbolo exportado `audioUrls`. */
export const audioUrls = (doc: DocBlock[]): string[] => {
	const out: string[] = [];
	for (const b of doc)
		if (b.type === 'audio') {
			const u = (b.data as { url: string }).url;
			if (u.trim()) out.push(u.trim());
		}
	return out;
};

/** Primera línea de texto: título derivado para tarjetas y lector. */
/** Símbolo exportado `firstLine`. */
export const firstLine = (doc: DocBlock[]): string =>
	extractText(doc).split('\n')[0]?.slice(0, 120) ?? '';
