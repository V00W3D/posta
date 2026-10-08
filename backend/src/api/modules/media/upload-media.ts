// TYPE: Functional
// ROLE: Endpoint POST /media (multipart upload, session quota).
// RESPONSIBILITY: Declaring its own contract and processing the file via the
// service. File presence and kind are manual business rules (400 vs 413).
// MAIN OPERATION: uploadMedia is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { processMedia } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with upload quota, multipart
 * form with an `archivo` File, 201 with urls on success. Size and kind fail
 * in the service with 413/400 (they need judgment, not declaration).
 */
/** Símbolo exportado `UploadMediaContract`. */
export const UploadMediaContract = {
	path: '/medios',
	method: 'POST',
	summary: 'Upload an image, PDF or audio file (multipart) as the session author.',
	tags: ['media'],
	guards: [enforceOrigin, requireSession, limit('subir')],
	I: [{ from: 'form', schema: v.looseObject({ archivo: v.unknown() }) }],
	O: v.object({ id: v.string(), url: v.string(), url_mini: v.string() }),
	outcomes: {
		201: 'Subido',
		400: 'Archivo inválido',
		401: 'Sin sesión',
		413: 'Supera los 5 MB',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'foto subida',
			sends: '(multipart con campo archivo)',
			answers: { id: '0f3b2a1e-...', url: '/medios/0f3b2a1e-...', url_mini: '/medios/0f3b2a1e-...?t=mini' },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /media.
 * Mount it with `app.route('/', uploadMedia)`.
 */
export const uploadMedia = defineEndpoint(UploadMediaContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Presence and kind are manual: a missing field is 400, an oversized or
	// corrupt file is decided by the service (413/400 with motive).
	const archivo = ctx.form['archivo'];
	if (!(archivo instanceof File)) throw new HTTPException(400, { message: 'Datos inválidos: archivo requerido' });
	const buf = new Uint8Array(await archivo.arrayBuffer());
	const m = await processMedia(buf, ctx.user.userId);
	return { status: 201, body: { id: m.id, url: m.url, url_mini: m.url_mini } };
});
