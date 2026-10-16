// TYPE: Functional
// ROLE: Descarga directa de posteos y chats (JSON/CSV/PDF) sin pasar por impresión.
// RESPONSIBILITY: Armar el archivo en el cliente y disparar la descarga.
// DEFINED: downloadPost, downloadThread.
import { extractText, shortTitle } from '$lib/contracts/doc';
import { precioMoneda } from '$lib/domain/post';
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

/** Líneas por página del PDF (cabecera + cuerpo). */
const LINES_PER_PAGE = 56;

/** Ancho de envoltura del cuerpo en el PDF. */
const PDF_WRAP = 92;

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
const toWinAnsi = (text: string): string => {
	let out = '';
	for (const ch of text) {
		const c = ch.codePointAt(0) ?? 63;
		out += c <= 255 ? String.fromCharCode(c) : '?';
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
 * Arma un PDF 1.4 mínimo (Helvetica, A4) con las líneas dadas.
 * @param title Título grande de la primera página.
 * @param sub Líneas chicas bajo el título.
 * @param body Texto plano del contenido.
 * @returns Blob application/pdf.
 */
const buildPdf = (title: string, sub: string[], body: string): Blob => {
	const pages: string[][] = [];
	let current: string[] = [];
	let count = 0;
	const push = (line: string): void => {
		current.push(line);
		count += 1;
		if (count >= LINES_PER_PAGE) {
			pages.push(current);
			current = [];
			count = 0;
		}
	};
	push(`# ${title}`);
	for (const m of sub) push(`· ${m}`);
	push('');
	for (const l of wrap(body, PDF_WRAP)) push(l);
	if (current.length > 0) pages.push(current);

	const n = pages.length;
	const objs: string[] = [];
	objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
	objs[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`;
	objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
	const streams: string[] = pages.map((lines) => {
		let y = 800;
		let s = 'BT /F1 11 Tf 14 TL ';
		for (const l of lines) {
			const big = l.startsWith('# ');
			s += `1 0 0 1 50 ${y} Tm ${big ? '/F1 16 Tf' : '/F1 11 Tf'} (${pdfString(toWinAnsi(big ? l.slice(2) : l))}) Tj `;
			y -= big ? 26 : 15;
		}
		return s + 'ET';
	});
	pages.forEach((_, i) => {
		const page = 4 + i * 2;
		objs[page] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${page + 1} 0 R >>`;
		objs[page + 1] = `<< /Length ${(streams[i] ?? '').length} >>\nstream\n${streams[i] ?? ''}\nendstream`;
	});
	const total = 3 + n * 2;
	let pdf = '%PDF-1.4\n';
	const offsets: number[] = [0];
	for (let i = 1; i <= total; i += 1) {
		offsets[i] = pdf.length;
		pdf += `${i} 0 obj\n${objs[i] ?? ''}\nendobj\n`;
	}
	const xref = pdf.length;
	pdf += `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
	for (let i = 1; i <= total; i += 1) pdf += `${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
	pdf += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
	const bytes = new Uint8Array(pdf.length);
	for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 255;
	return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Emite el archivo final en el formato elegido.
 * @param name Nombre base (sin extensión).
 * @param format json, csv o pdf.
 * @param json Objeto para el JSON.
 * @param csvHeader Cabecera del CSV.
 * @param csvRows Filas ya escapadas.
 * @param pdfTitle Título del PDF.
 * @param pdfSub Meta del PDF.
 * @param pdfBody Cuerpo del PDF.
 */
const emit = (
	name: string,
	format: ExportFormat,
	json: unknown,
	csvHeader: string,
	csvRows: string[][],
	pdfTitle: string,
	pdfSub: string[],
	pdfBody: string
): void => {
	if (format === 'json') {
		save(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), `${name}.json`);
		return;
	}
	if (format === 'csv') {
		save(new Blob([`${csvHeader}\n${csvRows.map((r) => r.map(cell).join(';')).join('\n')}\n`], { type: 'text/csv' }), `${name}.csv`);
		return;
	}
	save(buildPdf(pdfTitle, pdfSub, pdfBody), `${name}.pdf`);
}

/**
 * Descarga una posta en el formato elegido (el menú Exportar la llama).
 * @param post Posta ya cargada (detalle o tarjeta).
 * @param format json, csv o pdf.
 */
/** Símbolo exportado `downloadPost`. */
export const downloadPost = (post: Post, format: ExportFormat): void => {
	const title = shortTitle(post.doc) || 'Publicación';
	const text = extractText(post.doc);
	const pm = precioMoneda(post.items ?? []);
	const price = pm ? `${pm.precio}${pm.moneda ? ` ${pm.moneda}` : ''}` : null;
	emit(
		`posta-${post.id.slice(0, 8)}`,
		format,
		{ id: post.id, author: post.author_username, channel: post.canal, created: post.created_at, price, title, text, doc: post.doc },
		'id;author;channel;date;price;title;text',
		[[post.id, post.author_username, post.canal, post.created_at, price ?? '', title, text.replace(/\s+/g, ' ')]],
		title,
		[`@${post.author_username}`, `Canal ${post.canal}`, String(post.created_at), price ? `Precio ${price}` : ''].filter(Boolean),
		text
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
export const downloadThread = (name: string, title: string, lines: ChatLine[], format: ExportFormat): void => {
	emit(
		name,
		format,
		{ title, messages: lines },
		'date;author;text',
		lines.map((l) => [l.date, l.author, l.text.replace(/\s+/g, ' ')]),
		title,
		[`${lines.length} mensajes`],
		lines.map((l) => `[${l.date}] @${l.author}: ${l.text}`).join('\n')
	);
}
