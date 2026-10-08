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
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'foto normal', answers: '(bytes webp)', code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /media/:id.
 * Mount it with `app.route('/', readMedia)`.
 */
export const readMedia = defineEndpoint(ReadMediaContract, async (ctx) => {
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
	return {
		status: 200,
		body: data,
		headers: {
			'Content-Type': mime,
			'Cache-Control': 'public, max-age=31536000, immutable',
			'Access-Control-Allow-Origin': '*'
		}
	};
});
