// TYPE: Functional
// ROLE: PDF de una posta con el render real (misma técnica que carpeta:pdf).
import { Contract } from '../../contract.ts';
import { defineEndpoint } from '../../mount.ts';
import { limit } from '../../middleware/limits.ts';
import { isPublicPost } from '../../visibility.ts';
import { postDetailById } from './feed-rows.ts';
import { printPdf } from '../../../cdp.ts';
import { env } from '../../../env.ts';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── pdf.ts:  Endpoint GET /postas/:id/pdf (descarga el PDF de la posta). ──
/**
 * The contract removes all doubt: public post printed through headless
 * Chromium over the printable frontend sheet; restricted visibility answers
 * 404 like the share card (the printer carries no session).
 */
/** Símbolo exportado `PostPdfContract`. */
export const PostPdfContract = {
	path: '/postas/:id/pdf',
	method: 'GET',
	summary: 'Download the post rendered as PDF.',
	tags: ['posts'],
	guards: [limit('pdf')],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	examples: [{ title: 'pdf público', answers: '(bytes application/pdf)' }]
} satisfies Contract;

/** Base del frontend que sirve la hoja imprimible (dev local por defecto). */
const frontBase = (): string => {
	const configured = (env.FRONTEND_URL ?? '').replace(/\/+$/, '');
	if (configured) return configured;
	return 'http://127.0.0.1:1420';
}

/**
 * Ready Hono app answering GET /postas/:id/pdf.
 * Mount it with `app.route('/', postPdf)`.
 */
export const postPdf = defineEndpoint(PostPdfContract, async (ctx) => {
	const id = String(ctx.params['id']);
	const row = await postDetailById(id);
	// Misma regla que la tarjeta: lo no público no existe para el impresor.
	if (!row || !isPublicPost((row as { visibilidad?: string }).visibilidad)) throw new HTTPException(404, { message: 'No encontrado' });
	const bytes = await printPdf(`${frontBase()}/pdf/post/${id}`);
	return {
		status: 200,
		body: bytes,
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Disposition': `attachment; filename="posta-${id.slice(0, 8)}.pdf"`,
			'Cache-Control': 'public, max-age=300'
		}
	};
});
