// TYPE: Functional
// ROLE: Private thesis file: serves the carpeta PDF to admins only.
// RESPONSIBILITY: ReadCarpetaContract plus the disk read. No JSON: raw PDF bytes.
// DEFINES: ReadCarpetaContract, readCarpeta.
import { Contract } from '../../contract.ts';
import { requireRole } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { HTTPException } from 'hono/http-exception';
import { join } from 'node:path';
import * as v from 'valibot';

// ── carpeta.ts:  PDF privado de la carpeta TFI (solo admin). ──
/**
 * The contract removes all doubt: admin-only read, no inputs, answers the
 * generated PDF bytes (or 404 when `carpeta:pdf` never ran on this host).
 */
export const ReadCarpetaContract = {
	path: '/admin/carpeta',
	method: 'GET',
	summary: 'Download the TFI carpeta PDF (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	I: [],
	O: v.looseObject({}),
	outcomes: {
		200: 'PDF',
		404: 'Todavía no se generó el PDF en este servidor'
	},
	examples: [{ title: 'carpeta', answers: {} }]
} satisfies Contract;

/** Absolute path of the generated PDF (env override, repo `privado/` by default). */
const pdfPath = (): string =>
	process.env['CARPETA_PDF'] ??
	join(import.meta.dir, '..', '..', '..', '..', '..', 'privado', 'carpeta-tfi-posta.pdf');

/**
 * Ready Hono app answering GET /admin/carpeta.
 * Mount it with `app.route('/', readCarpeta)`.
 */
export const readCarpeta = defineEndpoint(ReadCarpetaContract, async (ctx) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const file = Bun.file(pdfPath());
	if (!(await file.exists())) throw new HTTPException(404, { message: 'PDF no generado' });
	return {
		status: 200,
		body: new Uint8Array(await file.arrayBuffer()),
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Disposition': 'inline; filename="carpeta-tfi-posta.pdf"'
		}
	};
});
