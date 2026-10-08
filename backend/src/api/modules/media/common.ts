// TYPE: Functional
// ROLE: Servicio de media: valida firma, reencoda a WebP sin EXIF y guarda en disco.
// RESPONSIBILITY: Convertir un upload en dos WebP (256 + 1280) con dedup por hash.
// MAIN OPERATION: procesarMedio(bytes, ownerId) valida, reencoda, deduplica y persiste.
import { createHash } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { media } from '../../../schema/posts.ts';

/**
 * Límite de subida de medios (5 MB).
 */
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
/**
 * Directorio de medios en disco (var de entorno MEDIOS_DIR).
 */
export const MEDIA_DIR = process.env.MEDIOS_DIR ?? './uploads/media'; // WIRE: var de entorno MEDIOS_DIR, no renombrar.

/**
 * Tipo de imagen aceptado por firma mágica.
 */
export type MediaType = 'jpeg' | 'png' | 'webp' | 'pdf' | 'mp3' | 'ogg' | 'wav';

// Valida el tipo por firma mágica, no por extensión ni Content-Type.
// Propósito: frenar el .exe renombrado a .jpg. Si la firma no cierra, 400.
/**
 * Detecta el tipo de imagen por firma mágica (no por extensión).
 * @param b Bytes del archivo.
 * @returns Tipo detectado o null si la firma no cierra.
 */
/** Símbolo exportado `typeFromSignature`. */
export const typeFromSignature = (b: Uint8Array): MediaType | null => {
	if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
	if (
		b.length >= 8 &&
		b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
		b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
	)
		return 'png';
	if (
		b.length >= 12 &&
		b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
		b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
	)
		return 'webp';
	if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return 'pdf';
	if (b.length >= 3 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return 'mp3';
	if (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'mp3';
	if (b.length >= 4 && b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return 'ogg';
	if (
		b.length >= 12 &&
		b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
		b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45
	)
		return 'wav';
	return null;
}

/**
 * Hash SHA-256 del archivo (clave de dedup).
 * @param b Bytes del archivo.
 * @returns Hex del hash.
 */
/** Símbolo exportado `hashMedia`. */
export const hashMedia = (b: Uint8Array): string => {
	return createHash('sha256').update(b).digest('hex');
}

/**
 * Medio guardado (id, URLs normal/mini y dimensiones).
 */
export type SavedMedia = {
	id: string;
	url: string;
	url_mini: string; // WIRE: clave JSON de respuesta, no renombrar.
	ancho: number; // WIRE: clave JSON de respuesta, no renombrar.
	alto: number; // WIRE: clave JSON de respuesta, no renombrar.
	bytes: number;
}

// Propósito: valida firma y tamaño, reencoda a WebP sin EXIF en dos tamaños y
// deduplica por hash (mismo archivo dos veces = un solo objeto). Si falla, error con motivo.
/**
 * Valida, reencoda a WebP (256 + 1280, sin EXIF) y persiste con dedup por hash.
 * @param raw Bytes del upload.
 * @param ownerId Dueño del medio.
 * @returns Medio guardado.
 * @throws HTTPException 400 si no es imagen válida; 413 si supera 5 MB.
 */
/** Símbolo exportado `processMedia`. */
export const processMedia = async (raw: Uint8Array, ownerId: string): Promise<SavedMedia> => {
	if (raw.length > MAX_MEDIA_BYTES)
		throw new HTTPException(413, { message: 'el archivo supera los 5 MB' });
	const kind = typeFromSignature(raw);
	if (!kind) throw new HTTPException(400, { message: 'el archivo no es una imagen, PDF o audio válido' });
	if (kind === 'pdf' || kind === 'mp3' || kind === 'ogg' || kind === 'wav') return saveRaw(raw, ownerId, kind);
	const hash = hashMedia(raw);
	const previous = await orm().select().from(media).where(eq(media.hash, hash)).limit(1);
	// Si la fila existe pero los archivos se perdieron, se regeneran abajo.
	const previousMissingFiles =
		previous[0] && !existsSync(path.join(MEDIA_DIR, `${previous[0].id}.webp`));
	if (previous[0] && !previousMissingFiles) {
		const p = previous[0];
		return { id: p.id, url: `/medios/${p.id}`, url_mini: `/medios/${p.id}?t=mini`, ancho: p.width, alto: p.height, bytes: p.bytes };
	}
	let normal: Buffer;
	let mini: Buffer;
	let meta: { width?: number; height?: number };
	try {
		const img = sharp(Buffer.from(raw)).rotate();
		meta = await img.metadata();
		normal = await sharp(Buffer.from(raw)).rotate().resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
		mini = await sharp(Buffer.from(raw)).rotate().resize({ width: 256, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
	} catch {
		throw new HTTPException(400, { message: 'la imagen está corrupta o no se pudo leer' });
	}
	if (!existsSync(MEDIA_DIR)) await mkdir(MEDIA_DIR, { recursive: true });
	const rows = await orm()
		.insert(media)
		.values({ ownerId, hash, bytes: normal.length, width: meta.width ?? 0, height: meta.height ?? 0, usedBy: '' })
		.onConflictDoNothing({ target: media.hash })
		.returning();
	let row = rows[0];
	if (!row) {
		const other = await orm().select().from(media).where(eq(media.hash, hash)).limit(1);
		row = other[0]!;
	} else {
		await writeFile(path.join(MEDIA_DIR, `${row.id}.webp`), normal);
		await writeFile(path.join(MEDIA_DIR, `${row.id}.mini.webp`), mini);
	}
	// Carrera: dos subidas iguales a la vez, una ganó el insert; la perdedora
	// reutiliza la fila sin pisar los archivos ya escritos.
	if (!existsSync(path.join(MEDIA_DIR, `${row.id}.webp`))) {
		await writeFile(path.join(MEDIA_DIR, `${row.id}.webp`), normal);
		await writeFile(path.join(MEDIA_DIR, `${row.id}.mini.webp`), mini);
	}
	return { id: row.id, url: `/medios/${row.id}`, url_mini: `/medios/${row.id}?t=mini`, ancho: row.width, alto: row.height, bytes: row.bytes };
}

/**
 * Portada de un PDF (primera página a WebP, 320 de ancho).
 * @param id Id del medio (el PDF ya está en disco).
 * @returns True si la portada quedó en disco.
 */
/** Símbolo exportado `makePdfCover`. */
export const makePdfCover = async (id: string): Promise<boolean> => {
	const tmp = path.join(MEDIA_DIR, `${id}.cover`);
	try {
		const proc = Bun.spawn(['pdftoppm', '-png', '-f', '1', '-l', '1', '-r', '40', path.join(MEDIA_DIR, `${id}.pdf`), tmp], { stdout: 'ignore', stderr: 'ignore' });
		const code = await proc.exited;
		if (code !== 0) return false;
		const png = new Uint8Array(await readFile(`${tmp}-1.png`));
		const cover = await sharp(png).resize({ width: 320, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
		await writeFile(path.join(MEDIA_DIR, `${id}.thumb.webp`), cover);
		await rm(`${tmp}-1.png`, { force: true });
		return true;
	} catch {
		return false;
	}
};

/**
 * Guarda un archivo tal cual (sin reencode), con dedup por hash.
 * @param raw Bytes del archivo.
 * @param ownerId Dueño del medio.
 * @param ext Extensión en disco (pdf, mp3, ogg o wav).
 * @returns Medio guardado (la mini del PDF es su portada si se pudo).
 */
/** Símbolo exportado `saveRaw`. */
export const saveRaw = async (raw: Uint8Array, ownerId: string, ext: 'pdf' | 'mp3' | 'ogg' | 'wav'): Promise<SavedMedia> => {
	const hash = hashMedia(raw);
	const previous = await orm().select().from(media).where(eq(media.hash, hash)).limit(1);
	if (previous[0] && existsSync(path.join(MEDIA_DIR, `${previous[0].id}.${ext}`))) {
		const p = previous[0];
		if (ext === 'pdf' && !existsSync(path.join(MEDIA_DIR, `${p.id}.thumb.webp`)))
			await makePdfCover(p.id);
		return { id: p.id, url: `/medios/${p.id}`, url_mini: `/medios/${p.id}?t=mini`, ancho: 0, alto: 0, bytes: p.bytes };
	}
	if (!existsSync(MEDIA_DIR)) await mkdir(MEDIA_DIR, { recursive: true });
	const rows = await orm()
		.insert(media)
		.values({ ownerId, hash, bytes: raw.length, width: 0, height: 0, usedBy: '' })
		.onConflictDoNothing({ target: media.hash })
		.returning();
	const row = rows[0] ?? (await orm().select().from(media).where(eq(media.hash, hash)).limit(1))[0]!;
	if (!existsSync(path.join(MEDIA_DIR, `${row.id}.${ext}`)))
		await writeFile(path.join(MEDIA_DIR, `${row.id}.${ext}`), Buffer.from(raw));
	if (ext === 'pdf' && !existsSync(path.join(MEDIA_DIR, `${row.id}.thumb.webp`)))
		await makePdfCover(row.id);
	return { id: row.id, url: `/medios/${row.id}`, url_mini: `/medios/${row.id}?t=mini`, ancho: 0, alto: 0, bytes: row.bytes };
}

// Marca un medio como usado (lo adopta una foto de perfil/posta/grupo) para
// que el job de huérfanos (INFRA-02) no lo borre.
/**
 * Marca un medio como usado por un perfil/posta/grupo (evita el job de huérfanos).
 * @param id Id del medio.
 * @param by Quién lo usa (p. ej. `perfil:<userId>`).
 */
/** Símbolo exportado `markMediaUsage`. */
export const markMediaUsage = async (id: string, by: string): Promise<void> => {
	const rows = await orm().select().from(media).where(eq(media.id, id)).limit(1);
	if (!rows[0]) return;
	await orm().update(media).set({ usedBy: by }).where(and(eq(media.id, id), eq(media.usedBy, '')));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Id propio si la URL es una ruta corta (`/<seg>/<uuid>`
 * opcionalmente con query) o absoluta con el mismo path; null si no.
 * La forma basta: `markMediaUsage` ignora los ids que no existen.
 * @param url URL ya validada (relativa propia o http/https).
 * @returns UUID o null.
 */
/** Símbolo exportado `ownMediaId`. */
export const ownMediaId = (url: string): string | null => {
	let path = url.trim();
	if (/^https?:\/\//i.test(path)) {
		try {
			path = new URL(path).pathname;
		} catch {
			return null;
		}
	}
	const parts = path.split('?')[0]!.split('/').filter(Boolean);
	if (parts.length !== 2) return null;
	const id = parts[1]!;
	return UUID_RE.test(id) ? id : null;
}
