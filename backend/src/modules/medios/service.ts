// TYPE: Functional
// ROLE: Servicio de medios: valida firma, reencoda a WebP sin EXIF y guarda en disco.
// RESPONSIBILITY: Convertir un upload en dos WebP (256 + 1280) con dedup por hash.
// MAIN OPERATION: procesarMedio(bytes, ownerId) valida, reencoda, deduplica y persiste.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { medios } from '../../schema.ts';

export const MAX_MEDIO_BYTES = 5 * 1024 * 1024;
export const DIR_MEDIOS = process.env.MEDIOS_DIR ?? './uploads/medios';

export type TipoMedio = 'jpeg' | 'png' | 'webp';

// Valida el tipo por firma mágica, no por extensión ni Content-Type.
// Propósito: frenar el .exe renombrado a .jpg. Si la firma no cierra, 400.
export function tipoPorFirma(b: Uint8Array): TipoMedio | null {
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
	return null;
}

export function hashMedio(b: Uint8Array): string {
	return createHash('sha256').update(b).digest('hex');
}

export interface MedioGuardado {
	id: string;
	url: string;
	url_mini: string;
	ancho: number;
	alto: number;
	bytes: number;
}

export class MedioInvalido extends Error {
	readonly status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.name = 'MedioInvalido';
		this.status = status;
	}
}

// Propósito: valida firma y tamaño, reencoda a WebP sin EXIF en dos tamaños y
// deduplica por hash (mismo archivo dos veces = un solo objeto). Si falla, error con motivo.
export async function procesarMedio(raw: Uint8Array, ownerId: string): Promise<MedioGuardado> {
	if (raw.length > MAX_MEDIO_BYTES)
		throw new MedioInvalido('la imagen supera los 5 MB', 413);
	const tipo = tipoPorFirma(raw);
	if (!tipo) throw new MedioInvalido('el archivo no es una imagen JPEG, PNG ni WebP válida');
	const hash = hashMedio(raw);
	const previas = await orm().select().from(medios).where(eq(medios.hash, hash)).limit(1);
	// Si la fila existe pero los archivos se perdieron, se regeneran abajo.
	const previaSinArchivos =
		previas[0] && !existsSync(path.join(DIR_MEDIOS, `${previas[0].id}.webp`));
	if (previas[0] && !previaSinArchivos) {
		const p = previas[0];
		return { id: p.id, url: `/medios/${p.id}`, url_mini: `/medios/${p.id}?t=mini`, ancho: p.ancho, alto: p.alto, bytes: p.bytes };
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
		throw new MedioInvalido('la imagen está corrupta o no se pudo leer');
	}
	if (!existsSync(DIR_MEDIOS)) await mkdir(DIR_MEDIOS, { recursive: true });
	const filas = await orm()
		.insert(medios)
		.values({ ownerId, hash, bytes: normal.length, ancho: meta.width ?? 0, alto: meta.height ?? 0, usadoPor: '' })
		.onConflictDoNothing({ target: medios.hash })
		.returning();
	let row = filas[0];
	if (!row) {
		const otra = await orm().select().from(medios).where(eq(medios.hash, hash)).limit(1);
		row = otra[0]!;
	} else {
		await writeFile(path.join(DIR_MEDIOS, `${row.id}.webp`), normal);
		await writeFile(path.join(DIR_MEDIOS, `${row.id}.mini.webp`), mini);
	}
	// Carrera: dos subidas iguales a la vez, una ganó el insert; la perdedora
	// reutiliza la fila sin pisar los archivos ya escritos.
	if (!existsSync(path.join(DIR_MEDIOS, `${row.id}.webp`))) {
		await writeFile(path.join(DIR_MEDIOS, `${row.id}.webp`), normal);
		await writeFile(path.join(DIR_MEDIOS, `${row.id}.mini.webp`), mini);
	}
	return { id: row.id, url: `/medios/${row.id}`, url_mini: `/medios/${row.id}?t=mini`, ancho: row.ancho, alto: row.alto, bytes: row.bytes };
}

// Marca un medio como usado (lo adopta una foto de perfil/posta/grupo) para
// que el job de huérfanos (INFRA-02) no lo borre.
export interface Almacen {
	readonly nombre: string;
	guardar(bytes: Uint8Array, ownerId: string): Promise<MedioGuardado>;
	leer(id: string, mini: boolean): Promise<Uint8Array | null>;
}

// Propósito: abstrae el almacenamiento (MED-03): disco local en desarrollo,
// objetos en producción. Los servicios usan esta interfaz, no rutas de disco.
// Decisión que toma: dónde persiste cada variante WebP. Falla si: el id no
// existe o el archivo se perdió (devuelve null, la ruta responde 404).
export const AlmacenDisco: Almacen = {
	nombre: 'disco',
	async guardar(bytes: Uint8Array, ownerId: string): Promise<MedioGuardado> {
		return procesarMedio(bytes, ownerId);
	},
	async leer(id: string, mini: boolean): Promise<Uint8Array | null> {
		try {
			const { readFile } = await import('node:fs/promises');
			const data = await readFile(path.join(DIR_MEDIOS, mini ? `${id}.mini.webp` : `${id}.webp`));
			return new Uint8Array(data);
		} catch {
			return null;
		}
	}
};

export async function marcarUsoMedio(id: string, por: string): Promise<void> {
	const filas = await orm().select().from(medios).where(eq(medios.id, id)).limit(1);
	if (!filas[0]) return;
	await orm().update(medios).set({ usadoPor: por }).where(and(eq(medios.id, id), eq(medios.usadoPor, '')));
}
