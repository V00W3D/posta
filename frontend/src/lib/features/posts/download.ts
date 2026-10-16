// TYPE: Functional
// ROLE: Descarga directa de posteos y chats (JSON/CSV/PDF) sin pasar por impresión.
// RESPONSIBILITY: Armar el archivo en el cliente y disparar la descarga.
// DEFINED: downloadPost, downloadThread.
import { extractText, imageUrls, shortTitle } from '$lib/contracts/doc';
import { precioMoneda } from '$lib/domain/post';
import type { Doc } from '$lib/contracts/doc';
import type { Post } from '$lib/domain/post';

/** Formatos del segundo nivel del menú Exportar. */
/** Símbolo exportado `ExportFormat`. */
export type ExportFormat = 'json' | 'csv' | 'pdf';

/** Una línea de chat ya resuelta a texto plano (la arma cada página). */
/** Símbolo exportado `ChatLine`. */
export type ChatLine = {
	author: string;
	date: string;
	text: string;
};

/** Foto lista para el PDF (bytes JPEG + tamaño original). */
type ReadyPhoto = {
	bytes: Uint8Array<ArrayBuffer>;
	width: number;
	height: number;
};

/** Tramo del cuerpo en orden del documento: títulos, párrafos, regla o foto. */
/** Símbolo exportado `BodyPart`. */
export type BodyPart =
	| { kind: 'head'; text: string }
	| { kind: 'sub'; text: string }
	| { kind: 'para'; text: string }
	| { kind: 'rule' }
	| { kind: 'photo'; url: string };

/** Líneas de texto por página (las fotos reservan su alto aparte). */
const LINES_PER_PAGE = 52;

/** Ancho de envoltura del cuerpo. */
const PDF_WRAP = 92;

/** Ancho útil A4 con márgenes de 50pt. */
const CONTENT_WIDTH = 495;

/** Alto máximo de foto (no tapa la página). */
const PHOTO_MAX_H = 420;

/** Ancho máximo de foto para bajar peso. */
const PHOTO_MAX_W = 900;

/** Índigo de la banda (0-1). */
const BRAND = [0.24, 0.2, 0.72] as const;

/**
 * Junta fotos de bloques imagen más portadas de fichas y enlaces.
 * @param doc Documento de la posta.
 * @returns URLs únicas en orden.
 */
const collectPhotos = (doc: Doc): string[] => {
	const out: string[] = [...imageUrls(doc)];
	for (const b of doc) {
		const d = b.data as { photo?: string; image?: string };
		for (const u of [d.photo, d.image]) {
			if (u && u.trim() && !out.includes(u.trim())) out.push(u.trim());
		}
	}
	return out;
}

/**
 * Dispara la descarga de un Blob con el nombre dado.
 * @param blob Contenido ya armado.
 * @param name Nombre del archivo (con extensión).
 */
const save = (blob: Blob, name: string): void => {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Envuelve un texto en líneas de como mucho `width` caracteres.
 * @param text Texto plano (puede traer saltos).
 * @param width Máximo por línea.
 * @returns Líneas listas para CSV/PDF.
 */
const wrap = (text: string, width: number): string[] => {
	const out: string[] = [];
	for (const paragraph of text.split('\n')) {
		let rest = paragraph.trim();
		if (!rest) {
			out.push('');
			continue;
		}
		while (rest.length > width) {
			let cut = rest.lastIndexOf(' ', width);
			if (cut < width / 2) cut = width;
			out.push(rest.slice(0, cut));
			rest = rest.slice(cut).trim();
		}
		out.push(rest);
	}
	return out;
}

/**
 * Escapa una celda CSV (comillas dobles + punto y coma de estas pampas).
 * @param value Texto de la celda.
 * @returns Celda entrecomillada.
 */
const cell = (value: string): string => `"${value.replace(/"/g, '""')}"`;

/**
 * Codifica a WinAnsi (latin1); lo que no entra se vuelve `?`.
 * @param text Texto unicode.
 * @returns Bytes latin1.
 */
const WINANSI_EXTRA: Record<number, number> = { 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2026: 0x85, 0x20ac: 0x80 };
const toWinAnsi = (text: string): string => {
	let out = '';
	for (const ch of text) {
		const c = ch.codePointAt(0) ?? 63;
		if (c <= 255) out += String.fromCharCode(c);
		else out += String.fromCharCode(WINANSI_EXTRA[c] ?? 63);
	}
	return out;
}

/**
 * Escapa paréntesis y barras de un string PDF.
 * @param text Línea ya en latin1.
 * @returns Línea segura entre paréntesis.
 */
const pdfString = (text: string): string => text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

/**
 * Baja una foto, la pasa por canvas y la deja en JPEG liviano.
 * @param url URL absoluta o relativa al sitio.
 * @returns Foto lista o null si falla (CORS, formato, red).
 */
const fetchPhoto = async (url: string): Promise<ReadyPhoto | null> => {
	try {
		const abs = new URL(url, window.location.origin).toString();
		const res = await fetch(abs);
		if (!res.ok) return null;
		const blob = await res.blob();
		const bmp = await createImageBitmap(blob);
		const scale = Math.min(1, PHOTO_MAX_W / bmp.width);
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(bmp.width * scale));
		canvas.height = Math.max(1, Math.round(bmp.height * scale));
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
		bmp.close();
		const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
		const bin = atob(dataUrl.split(',')[1] ?? '');
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
		return { bytes, width: canvas.width, height: canvas.height };
	} catch {
		return null;
	}
}

/**
 * Estado de una página en armado (operadores + fotos que usa).
 */
type DraftPage = {
	ops: string;
	photos: number[];
};

/**
 * Arma un PDF 1.4 con banda índigo, texto y fotos JPEG en orden.
 * @param title Título blanco sobre la banda.
 * @param sub Líneas chicas bajo el título.
 * @param parts Párrafos y fotos en orden del documento.
 * @returns Blob application/pdf.
 */
const buildPdf = async (title: string, sub: string[], parts: BodyPart[]): Promise<Blob> => {
	const photos: ReadyPhoto[] = [];
	const photoOf = new Map<string, number>();
	for (const p of parts) {
		if (p.kind !== 'photo' || photoOf.has(p.url)) continue;
		const ready = await fetchPhoto(p.url);
		if (ready) {
			photoOf.set(p.url, photos.length);
			photos.push(ready);
		}
	}
	const pages: DraftPage[] = [{ ops: '', photos: [] }];
	let y = 800;
	const need = (h: number): DraftPage => {
		const last = pages[pages.length - 1];
		if (last && y - h >= 60) return last;
		const fresh: DraftPage = { ops: '', photos: [] };
		pages.push(fresh);
		y = 800;
		return fresh;
	};
	// Banda índigo + título solo en la primera.
	const band = (pg: DraftPage): void => {
		pg.ops += `${BRAND[0]} ${BRAND[1]} ${BRAND[2]} rg 0 742 595 100 re f 1 1 1 rg `;
	};
	const first = pages[0];
	if (first && pages.length === 1) band(first);
	const INK = '0.1 0.1 0.16 rg';
	const line = (text: string, level: 'head' | 'sub' | 'para', white: boolean): void => {
		const font = level === 'head' ? '/F2 17 Tf' : level === 'sub' ? '/F2 12 Tf' : '/F1 11 Tf';
		const step = level === 'head' ? 28 : level === 'sub' ? 20 : 15;
		const pg = need(step);
		pg.ops += `1 0 0 1 50 ${y} Tm ${font} ${white ? '1 1 1 rg' : INK} (${pdfString(toWinAnsi(text))}) Tj `;
		y -= step;
	};
	const rule = (): void => {
		const pg = need(16);
		pg.ops += `0.75 0.77 0.95 RG 1 w 50 ${y} m 545 ${y} l S `;
		y -= 16;
	};
	line(title, 'head', pages.length === 1);
	for (const m of sub) line(`· ${m}`, 'para', pages.length === 1 && y > 700);
	for (const p of parts) {
		if (p.kind === 'rule') {
			rule();
		} else if (p.kind === 'photo') {
			const idx = photoOf.get(p.url);
			const ready = idx === undefined ? undefined : photos[idx];
			if (!ready) continue;
			const scale = Math.min(1, CONTENT_WIDTH / ready.width, PHOTO_MAX_H / ready.height);
			const w = ready.width * scale;
			const h = ready.height * scale;
			const pg = need(h + 8);
			pg.photos.push(photos.indexOf(ready));
			y -= h;
			pg.ops += `q ${w} 0 0 ${h} 50 ${y} cm /Im${photos.indexOf(ready)} Do Q `;
			y -= 14;
		} else {
			for (const l of wrap(p.text, PDF_WRAP)) {
				if (!l) {
					y -= 8;
					continue;
				}
				line(l, p.kind, false);
			}
			y -= 6;
		}
	}
	// Objetos: 1 catálogo, 2 páginas, 3 fuentes; luego página+contenido, fotos al final.
	const n = pages.length;
	const fontBase = 4 + n * 2;
	const imgBase = fontBase + 2;
	const objs: string[] = [];
	const raws: Uint8Array<ArrayBuffer>[] = [];
	objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
	objs[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`;
	objs[3] = `<< /F1 ${fontBase} 0 R /F2 ${fontBase + 1} 0 R >>`;
	objs[fontBase] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
	objs[fontBase + 1] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
	pages.forEach((pg, i) => {
		const page = 4 + i * 2;
		const names = pg.photos.map((g) => `/Im${g} ${imgBase + g} 0 R`).join(' ');
		objs[page] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font 3 0 R${names ? ` /XObject << ${names} >>` : ''} >> /Contents ${page + 1} 0 R >>`;
		objs[page + 1] = `<< /Length ${pg.ops.length} >>\nstream\n${pg.ops}\nendstream`;
	});
	photos.forEach((ph, g) => {
		objs[imgBase + g] = `<< /Type /XObject /Subtype /Image /Width ${ph.width} /Height ${ph.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${ph.bytes.length} >>\nstream`;
		raws[imgBase + g] = ph.bytes;
	});
	const total = imgBase + photos.length - 1;
	/** Pasa un tramo latin1 a bytes tal cual (UTF-8 rompería tildes y el xref). */
	const enc = (t: string): Uint8Array<ArrayBuffer> => {
		const b = new Uint8Array(t.length);
		for (let i = 0; i < t.length; i += 1) b[i] = t.charCodeAt(i) & 255;
		return b;
	};
	let head = '%PDF-1.4\n';
	const offsets: number[] = [0];
	let size = head.length;
	const parts2: (string | Uint8Array<ArrayBuffer>)[] = [head];
	for (let i = 1; i <= total; i += 1) {
		offsets[i] = size;
		const pre = `${i} 0 obj\n${objs[i] ?? ''}\n`;
		const raw = raws[i];
		if (raw) {
			parts2.push(pre);
			parts2.push(raw);
			parts2.push('\nendstream\nendobj\n');
			size += pre.length + raw.length + '\nendstream\nendobj\n'.length;
		} else {
			const full = `${pre}endobj\n`;
			parts2.push(full);
			size += full.length;
		}
	}
	let xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
	for (let i = 1; i <= total; i += 1) xref += `${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
	xref += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF`;
	parts2.push(xref);
	return new Blob(parts2.map((q) => (typeof q === 'string' ? enc(q) : q)), { type: 'application/pdf' });
}

/**
 * Emite el archivo final en el formato elegido.
 * @param name Nombre base (sin extensión).
 * @param format json, csv o pdf.
 * @param json Objeto para el JSON.
 * @param csvHeader Cabecera del CSV.
 * @param csvRows Filas ya escapadas.
 * @param pdfTitle Título del PDF.
 * @param pdfSub Subtítulos del PDF.
 * @param pdfParts Cuerpo del PDF en orden.
 */
const emit = async (
	name: string,
	format: ExportFormat,
	json: unknown,
	csvHeader: string,
	csvRows: string[][],
	pdfTitle: string,
	pdfSub: string[],
	pdfParts: BodyPart[]
): Promise<void> => {
	if (format === 'json') {
		save(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), `${name}.json`);
		return;
	}
	if (format === 'csv') {
		save(new Blob([`${csvHeader}\n${csvRows.map((r) => r.map(cell).join(';')).join('\n')}\n`], { type: 'text/csv' }), `${name}.csv`);
		return;
	}
	save(await buildPdf(pdfTitle, pdfSub, pdfParts), `${name}.pdf`);
}

/**
 * Parte el texto en párrafos no vacíos.
 * @param text Texto plano del documento.
 * @returns Un BodyPart por párrafo.
 */
const parasOf = (text: string): BodyPart[] =>
	text
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean)
		.map((l) => ({ kind: 'para', text: l }) as BodyPart);

/**
 * Descarga una posta en el formato elegido (el menú Exportar la llama).
 * @param post Posta ya cargada (detalle o tarjeta).
 * @param format json, csv o pdf.
 */
/** Símbolo exportado `downloadPost`. */
export const downloadPost = async (post: Post, format: ExportFormat): Promise<void> => {
	const title = shortTitle(post.doc) || 'Publicación';
	const text = extractText(post.doc);
	const pm = precioMoneda(post.items ?? []);
	const price = pm ? `${pm.precio}${pm.moneda ? ` ${pm.moneda}` : ''}` : null;
	const photos = collectPhotos(post.doc);
	const sub = [`@${post.author_username}`, `Canal ${post.canal}`, String(post.created_at), price ? `Precio ${price}` : ''].filter(Boolean);
	const parts: BodyPart[] = [];
	for (const b of post.doc) {
		const d = b.data as Record<string, unknown>;
		const str = (v: unknown): string => (typeof v === 'string' ? v : '');
		if (b.type === 'heading') parts.push({ kind: 'head', text: str(d['text']) });
		else if (b.type === 'subheading') parts.push({ kind: 'sub', text: str(d['text']) });
		else if (b.type === 'text') {
			const spans = d['spans'] as { text: string; bold?: boolean; italic?: boolean }[] | undefined;
			const flat = Array.isArray(spans)
				? spans.map((x) => (x.bold ? `*${x.text}*` : x.italic ? `_${x.text}_` : x.text)).join('')
				: str(d['text']);
			for (const l of flat.split('\n')) parts.push({ kind: 'para', text: l });
		} else if (b.type === 'list')
			((d['items'] as string[]) ?? []).forEach((it, i) =>
				parts.push({ kind: 'para', text: d['ordered'] === true ? `${i + 1}. ${it}` : `• ${it}` })
			);
		else if (b.type === 'quote') parts.push({ kind: 'para', text: `«${str(d['text'])}»` });
		else if (b.type === 'divider') parts.push({ kind: 'rule' });
		else if (b.type === 'table')
			for (const r of ((d['rows'] as string[][]) ?? [])) parts.push({ kind: 'para', text: r.join(' | ') });
		else if (b.type === 'image' && str(d['url'])) parts.push({ kind: 'photo', url: str(d['url']) });
		else if (b.type === 'video') parts.push({ kind: 'para', text: `Video: ${str(d['url'])}` });
		else if (b.type === 'file') parts.push({ kind: 'para', text: `Archivo: ${str(d['name']) || str(d['url'])}` });
		else if (b.type === 'audio') parts.push({ kind: 'para', text: `Audio: ${str(d['url'])}` });
		else if (b.type === 'date') parts.push({ kind: 'para', text: `${str(d['label']) || 'Fecha'}: ${str(d['at'])}` });
		else if (b.type === 'item') {
			parts.push({ kind: 'sub', text: str(d['title']) });
			if (str(d['description'])) parts.push({ kind: 'para', text: str(d['description']) });
			for (const f of ((d['fields'] as { key: string; value: string }[]) ?? []))
				parts.push({ kind: 'para', text: `${f.key}: ${f.value}` });
			if (str(d['photo'])) parts.push({ kind: 'photo', url: str(d['photo']) });
		} else if (b.type === 'poll') {
			parts.push({ kind: 'sub', text: str(d['question']) });
			for (const o of ((d['options'] as string[]) ?? [])) parts.push({ kind: 'para', text: `– ${o}` });
		} else if (b.type === 'link') {
			if (str(d['title'])) parts.push({ kind: 'sub', text: str(d['title']) });
			if (str(d['description'])) parts.push({ kind: 'para', text: str(d['description']) });
			parts.push({ kind: 'para', text: str(d['url']) });
		}
	}
	await emit(
		`posta-${post.id.slice(0, 8)}`,
		format,
		{ id: post.id, author: post.author_username, channel: post.canal, created: post.created_at, price, title, text, photos, doc: post.doc },
		'id;author;channel;date;price;title;text;photos',
		[[post.id, post.author_username, post.canal, post.created_at, price ?? '', title, text.replace(/\s+/g, ' '), photos.join(' | ')]],
		title,
		sub,
		parts.length > 0 ? parts : parasOf(text)
	);
}

/**
 * Descarga un hilo de chat en el formato elegido.
 * @param name Nombre base del archivo (sin extensión).
 * @param title Título del documento.
 * @param lines Mensajes ya ordenados.
 * @param format json, csv o pdf.
 */
/** Símbolo exportado `downloadThread`. */
export const downloadThread = async (name: string, title: string, lines: ChatLine[], format: ExportFormat): Promise<void> => {
	await emit(
		name,
		format,
		{ title, messages: lines },
		'date;author;text',
		lines.map((l) => [l.date, l.author, l.text.replace(/\s+/g, ' ')]),
		title,
		[`${lines.length} mensajes`],
		lines.map((l) => ({ kind: 'para', text: `[${l.date}] @${l.author}: ${l.text}` }) as BodyPart)
	);
}
