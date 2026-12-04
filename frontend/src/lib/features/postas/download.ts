// TYPE: Functional
// ROLE: Descarga directa de posteos y chats (el PDF lo renderiza el backend).
// RESPONSIBILITY: JSON/CSV en el cliente; el PDF viaja al endpoint del backend.
// DEFINED: downloadPost, downloadThread, descargarPdf.
import { extractText, imageUrls, shortTitle } from '$lib/contracts/doc';
import { precioMoneda } from '$lib/dominio/post';
import { BASE_URL } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';
import { shortId } from '$lib/utils';
import type { Doc } from '$lib/contracts/doc';
import type { Post } from '$lib/dominio/post';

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
 * Escapa una celda CSV (comillas dobles + punto y coma de estas pampas).
 * @param value Texto de la celda.
 * @returns Celda entrecomillada.
 */
const cell = (value: string): string => `"${value.replace(/"/g, '""')}"`;

/**
 * Descarga el PDF renderizado por el backend (misma técnica que carpeta:pdf).
 * @param id Id de la posta.
 */
/** Símbolo exportado `descargarPdf`. */
export const descargarPdf = (id: string): void => {
	const a = document.createElement('a');
	a.href = `${BASE_URL.replace(/\/+$/, '')}${Rutas.PostPdf.path({ id })}`;
	a.rel = 'noreferrer';
	document.body.appendChild(a);
	a.click();
	a.remove();
}

/**
 * Descarga una posta en JSON o CSV; el PDF lo sirve el backend.
 * @param post Posta ya cargada (detalle o tarjeta).
 * @param format json, csv o pdf.
 */
/** Símbolo exportado `downloadPost`. */
export const downloadPost = (post: Post, format: ExportFormat): void => {
	if (format === 'pdf') {
		descargarPdf(post.id);
		return;
	}
	const title = shortTitle(post.doc) || 'Publicación';
	const text = extractText(post.doc);
	const pm = precioMoneda(post.items ?? []);
	const price = pm ? `${pm.precio}${pm.moneda ? ` ${pm.moneda}` : ''}` : null;
	const photos = collectPhotos(post.doc);
	const base = `posta-${shortId(post.id, '')}`;
	if (format === 'json') {
		const json = { id: post.id, author: post.author_username, channel: post.canal, created: post.created_at, price, title, text, photos, doc: post.doc };
		save(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), `${base}.json`);
		return;
	}
	const row = [post.id, post.author_username, post.canal, post.created_at, price ?? '', title, text.replace(/\s+/g, ' '), photos.join(' | ')]
		.map(cell)
		.join(';');
	save(new Blob([`id;author;channel;date;price;title;text;photos\n${row}\n`], { type: 'text/csv' }), `${base}.csv`);
}

/**
 * Descarga un hilo de chat en JSON o CSV.
 * @param name Nombre base del archivo (sin extensión).
 * @param title Título del documento.
 * @param lines Mensajes ya ordenados.
 * @param format json o csv.
 */
/** Símbolo exportado `downloadThread`. */
export const downloadThread = (name: string, title: string, lines: ChatLine[], format: Extract<ExportFormat, 'json' | 'csv'>): void => {
	if (format === 'json') {
		save(new Blob([JSON.stringify({ title, messages: lines }, null, 2)], { type: 'application/json' }), `${name}.json`);
		return;
	}
	const rows = lines.map((l) => [l.date, l.author, l.text.replace(/\s+/g, ' ')].map(cell).join(';')).join('\n');
	save(new Blob([`date;author;text\n${rows}\n`], { type: 'text/csv' }), `${name}.csv`);
}
