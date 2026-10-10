// TYPE: Functional
// ROLE: Serialización de la copia de datos (CSV y ZIP sin compresión).
// RESPONSIBILITY: Convertir el JSON de exportación a CSV (RFC 4180) y a ZIP
// con entradas almacenadas (sin compresión: el contenedor basta, cero dependencias).
// MAIN OPERATION: copyFiles() arma json+csvs; toZip() los empaqueta.

import { extractText, type Doc } from '../../../contracts/doc.ts';

// Fila de posta tal como la arma buildExport (doc en bloques, resto plano).
type PostRow = {
	id: string;
	doc: unknown;
	canal: string;
	visibilidad: string;
	createdAt: Date | string;
};

// Fila de mensaje propio normalizada (el JSON de wire trae claves españolas).
type MessageRow = {
	id: string;
	contextType: string;
	contextId: string;
	cuerpo: string;
	createdAt: Date | string;
};

/** Fecha ISO de un Date o string (la copia serializada trae strings). */
const isoOf = (v: Date | string): string => (v instanceof Date ? v.toISOString() : String(v));

/**
 * Celda CSV según RFC 4180: comillas dobles si hay coma, comilla o salto.
 * @param v Valor crudo.
 * @returns Celda escapada.
 */
const cellOf = (v: unknown): string => {
	const s = v === null || v === undefined ? '' : String(v);
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * Filas a CSV con BOM para que Excel lo abra como UTF-8.
 * @param headers Encabezados.
 * @param rows Filas de celdas.
 * @returns Texto CSV.
 */
const rowsToCsv = (headers: string[], rows: string[][]): string =>
	`﻿${[headers, ...rows].map((r) => r.map(cellOf).join(',')).join('\n')}\n`;

/** Tabla de CRC-32 (IEEE) para el ZIP. */
const CRC_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c;
	}
	return t;
})();

/**
 * CRC-32 de un buffer.
 * @param data Bytes.
 * @returns CRC-32 sin signo.
 */
const crc32 = (data: Uint8Array): number => {
	let c = 0xffffffff;
	for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
};

/** Concatena buffers. */
const concat = (parts: Uint8Array[]): Uint8Array => {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
};

/** Escribe un entero de 16 bits little-endian. */
const u16 = (v: number): Uint8Array => new Uint8Array([v & 0xff, (v >> 8) & 0xff]);

/** Escribe un entero de 32 bits little-endian. */
const u32 = (v: number): Uint8Array =>
	new Uint8Array([v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff]);

/** Archivo dentro del ZIP (nombre ASCII, bytes crudos). */
export type ZipFile = { name: string; data: Uint8Array };

/**
 * Empaqueta archivos en un ZIP con entradas almacenadas (método 0, sin
 * compresión). Válido según APPNOTE y legible por cualquier descompresor.
 * @param files Archivos a incluir.
 * @returns Bytes del ZIP.
 */
/** Símbolo exportado `toZip`. */
export const toZip = (files: ZipFile[]): Uint8Array => {
	const enc = new TextEncoder();
	const body: Uint8Array[] = [];
	const central: Uint8Array[] = [];
	let offset = 0;
	for (const f of files) {
		const name = enc.encode(f.name);
		const crc = crc32(f.data);
		body.push(
			concat([
				u32(0x04034b50),
				u16(20),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(crc),
				u32(f.data.length),
				u32(f.data.length),
				u16(name.length),
				u16(0),
				name,
				f.data
			])
		);
		central.push(
			concat([
				u32(0x02014b50),
				u16(20),
				u16(20),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(crc),
				u32(f.data.length),
				u32(f.data.length),
				u16(name.length),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(0),
				u32(offset),
				name
			])
		);
		offset += 30 + name.length + f.data.length;
	}
	const centralBytes = concat(central);
	return concat([
		...body,
		centralBytes,
		concat([
			u32(0x06054b50),
			u16(0),
			u16(0),
			u16(files.length),
			u16(files.length),
			u32(centralBytes.length),
			u32(offset),
			u16(0)
		])
	]);
};

/**
 * Deriva los tres archivos de la copia desde el payload JSON.
 * @param data Payload tal como lo arma buildExport.
 * @returns JSON, CSV de postas y CSV de mensajes propios.
 */
/** Símbolo exportado `copyFiles`. */
export const copyFiles = (data: Record<string, unknown>): ZipFile[] => {
	const enc = new TextEncoder();
	const postas = (data['postas'] as PostRow[] | undefined) ?? [];
	const messages = ((data['mensajes_propios'] as Record<string, unknown>[] | undefined) ?? []).map(
		(wire) => ({
			id: String(wire['id'] ?? ''),
			// Claves de wire en español (formato público versionado): se leen por string.
			contextType: String(wire['contextoTipo'] ?? ''),
			contextId: String(wire['contextoId'] ?? ''),
			cuerpo: String(wire['cuerpo'] ?? ''),
			createdAt: String(wire['createdAt'] ?? '')
		})
	);
	const postCsv = rowsToCsv(
		['id', 'canal', 'texto', 'visibilidad', 'creado'],
		postas.map((p) => [p.id, p.canal, extractText((p.doc ?? []) as Doc), p.visibilidad, isoOf(p.createdAt)])
	);
	const messageCsv = rowsToCsv(
		['id', 'contexto_tipo', 'contexto_id', 'cuerpo', 'creado'],
		messages.map((m) => [m.id, m.contextType, m.contextId, m.cuerpo, isoOf(m.createdAt)])
	);
	return [
		{ name: 'mis-datos.json', data: enc.encode(JSON.stringify(data, null, 2)) },
		{ name: 'postas.csv', data: enc.encode(postCsv) },
		{ name: 'mensajes.csv', data: enc.encode(messageCsv) }
	];
};
