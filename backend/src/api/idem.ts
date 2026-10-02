// TYPE: Functional
// ROLE: Idempotencia declarativa de escrituras (Idempotency-Key).
// RESPONSIBILITY: Reintento seguro sin repetir el efecto: misma key + mismo
// body devuelve la respuesta guardada; misma key + otro body es 422.
// MAIN OPERATION: runIdempotent ejecuta o repite alrededor de produce().

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import {
	claveIdempotente,
	huellaDe,
	idemBuscarAsync,
	idemGuardarAsync
} from '../utils/idempotencia.ts';

/**
 * Runs produce() once per key and replays the stored answer on retry.
 * - No key: runs directly (same as before, no behavior change).
 * - Same key + same body hash: answers the stored status, body and Location
 *   without running the effect again.
 * - Same key + different body: 422 without running anything.
 * Storage fails open (the answer was already produced).
 */
export const runIdempotent = async (
	c: Context,
	owner: string,
	body: unknown,
	produce: () => Promise<Response>
): Promise<Response> => {
	// Malformed key fails here with 400 carrying the header as field.
	const key = claveIdempotente(c.req.header('Idempotency-Key'));
	if (!key) return produce();
	// Same body hash as the stored one: otherwise someone reuses keys.
	const huella = huellaDe(body);
	const previa = await idemBuscarAsync(owner, key);
	if (previa) {
		if (previa.huella != null && previa.huella !== huella)
			throw new HTTPException(422, { message: 'Datos inválidos: la Idempotency-Key ya se usó con otro contenido' });
		if (previa.location) c.header('Location', previa.location);
		c.header('Content-Type', 'application/json');
		return c.body(previa.cuerpo, previa.status as 200);
	}
	// First time: run, then store a clone (status + body + Location + hash).
	const res = await produce();
	const stored = res.clone();
	await idemGuardarAsync(owner, key, await stored.text(), res.headers.get('location'), res.status, huella);
	return res;
};
