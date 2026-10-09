// TYPE: Functional
// ROLE: Endpoint GET /media/:id (public bytes with open CORS).
// RESPONSIBILITY: Declaring its own contract and serving the stored WebP
// (normal 1280 or mini 256) as raw bytes with immutable cache.
// MAIN OPERATION: readMedia is a ready Hono app answering the contract.

import * as v from 'valibot';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { HTTPException } from 'hono/http-exception';
import { eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { media } from '../../../schema/posts.ts';
import { MEDIA_DIR } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public read, uuid param (malformed is 404
 * without oracle), optional mini size, raw bytes or 404 without oracle.
 */
export const ReadMediaContract = {
	path: '/medios/:id',
	method: 'GET',
	summary: 'Read a stored image (normal or mini).',
	tags: ['media'],
	guards: [],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ t: v.optional(v.picklist(['mini'])) }) }
	],
	outcomes: { 200: 'OK' },
	examples: [{ title: 'foto normal', answers: '(bytes webp)' }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /media/:id.
 * Mount it with `app.route('/', readMedia)`.
 */
export const readMedia = defineEndpoint(ReadMediaContract, async (ctx, raw) => {
	const id = String(ctx.params['id']);
	const mini = (ctx.query as Record<string, unknown>)['t'] === 'mini';
	// Missing row and missing file answer the same 404: no oracle on existence.
	const rows = await orm().select().from(media).where(eq(media.id, id)).limit(1);
	if (!rows[0]) throw new HTTPException(404);
	const RAWS: Record<string, string> = { pdf: 'application/pdf', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' };
	let data: Uint8Array;
	let mime = 'image/webp';
	try {
		data = new Uint8Array(await readFile(path.join(MEDIA_DIR, mini ? `${id}.mini.webp` : `${id}.webp`)));
	} catch {
		// La mini de un PDF es su portada; si existe se sirve acá.
		if (mini) try {
			data = new Uint8Array(await readFile(path.join(MEDIA_DIR, `${id}.thumb.webp`)));
			return {
				status: 200,
				body: data,
				headers: {
					'Content-Type': 'image/webp',
					'Cache-Control': 'public, max-age=31536000, immutable',
					'Access-Control-Allow-Origin': '*'
				}
			};
		} catch {
			// Sin portada: sigue el archivo original abajo.
		}
		let found = false;
		for (const [ext, type] of Object.entries(RAWS)) {
			try {
				data = new Uint8Array(await readFile(path.join(MEDIA_DIR, `${id}.${ext}`)));
				mime = type;
				found = true;
				break;
			} catch {
				continue;
			}
		}
		if (!found) throw new HTTPException(404);
		data = data!;
	}
	// Rango para audio/video: los navegadores piden `bytes=` al hacer seek.
	// Sin 206 el player carga igual (archivos chicos), pero no puede saltar.
	const range = (raw as { req: { header: (k: string) => string | undefined } }).req.header('range')?.match(/^bytes=(\d*)-(\d*)$/);
	const base = {
		'Content-Type': mime,
		'Cache-Control': 'public, max-age=31536000, immutable',
		'Access-Control-Allow-Origin': '*',
		'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges',
		'Accept-Ranges': 'bytes'
	};
	if (range && (range[1] !== '' || range[2] !== '')) {
		const start = range[1] === '' ? Math.max(0, data.length - Number(range[2])) : Number(range[1]);
		const end = range[2] === '' ? data.length - 1 : Math.min(Number(range[2]), data.length - 1);
		if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < data.length)
			return {
				status: 206,
				body: data.slice(start, end + 1),
				headers: {
					...base,
					'Content-Range': `bytes ${start}-${end}/${data.length}`,
					'Content-Length': String(end - start + 1)
				}
			};
	}
	return { status: 200, body: data, headers: base };
});
