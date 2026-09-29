// TYPE: Functional
// ROLE: Rutas de medios: POST /medios (multipart) y GET /medios/:id con CORS abierto.
// RESPONSIBILITY: Exponer la subida propia y el archivo WebP para el mapa.
// MAIN OPERATION: mediosRoutes registra la subida (sesión + política subir) y la lectura pública.
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { medios } from '../../schema.ts';
import { exigirOrigen, requerirSesion, usuarioDe } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';
import { handler, UuidParam } from '../../utils/handlers.ts';
import { DIR_MEDIOS, MedioInvalido, procesarMedio } from './service.ts';

const TamanioQuery = v.object({ t: v.optional(v.picklist(['mini'])) });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mediosRoutes(): Hono {
	const app = new Hono();
	// Subida: multipart campo "archivo", sesión + política subir (20/hora).
	// Responde 201 {id, url, url_mini}; 400 tipo/corrupta; 413 >5MB; 429.
	app.post('/medios', exigirOrigen, requerirSesion, limitar('subir'), async (c) => {
		let form: FormData;
		try {
			form = await c.req.formData();
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: archivo requerido' });
		}
		const archivo = form.get('archivo');
		// TODO(MED-01): aceptar "url" en el form, descargarla en el servidor y
		// guardarla como propia (hoy pegar URL externa sigue como está).
		if (!(archivo instanceof File)) throw new HTTPException(400, { message: 'Datos inválidos: archivo requerido' });
		const buf = new Uint8Array(await archivo.arrayBuffer());
		try {
			const m = await procesarMedio(buf, usuarioDe(c).userId);
			return c.json(m, 201);
		} catch (e) {
			if (e instanceof MedioInvalido) throw new HTTPException(e.status as 400, { message: e.message });
			throw e;
		}
	});
	// Lectura pública con CORS abierto para el canvas del mapa (crossOrigin ok).
	// ?t=mini sirve la miniatura de 256; sin param, la normal de 1280.
	const verHandler = handler({
		params: UuidParam,
		query: TamanioQuery,
		handler: async (c, { params, query }) => {
			const id = params.id;
		const filas = await orm().select().from(medios).where(eq(medios.id, id)).limit(1);
		if (!filas[0]) return c.json({ error: { code: 'NOT_FOUND', message: 'No encontrado' } }, 404);
		const mini = query.t === 'mini';
		const archivo = path.join(DIR_MEDIOS, mini ? `${id}.mini.webp` : `${id}.webp`);
		let data: Buffer;
		try {
			data = Buffer.from(await readFile(archivo));
		} catch {
			return c.json({ error: { code: 'NOT_FOUND', message: 'No encontrado' } }, 404);
		}
		c.header('Content-Type', 'image/webp');
		c.header('Cache-Control', 'public, max-age=31536000, immutable');
		c.header('Access-Control-Allow-Origin', '*');
		return c.body(new Uint8Array(data));
		}
	});
	app.get('/medios/:id', ...verHandler);
	return app;
}
