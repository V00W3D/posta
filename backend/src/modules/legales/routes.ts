// TYPE: Functional
// ROLE: Endpoints legales públicos y aceptación versionada con sesión.
// RESPONSIBILITY: Servir los 3 docs desde contenido.ts y guardar la aceptación.
// MAIN OPERATION: legalesRoutes monta GET /terminos|/privacidad|/normas y POST /me/terminos.

import { Hono } from 'hono';
import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { handler } from '../../api/validation.ts';
import { requerirSesion, usuarioDe, exigirOrigen } from '../auth/guard.ts';
import { LEGALES_VERSION, LEGALES_VIGENCIA, LEGALES_AVISO, docLegal } from './contenido.ts';

// Sirve un doc legal público: {version, vigencia, aviso, titulo, cuerpo}.
function docHandler(clave: 'terminos' | 'privacidad' | 'normas') {
	return handler({
		handler: async (c) => {
			const doc = docLegal(clave)!;
			return c.json(
				{
					version: LEGALES_VERSION,
					vigencia: LEGALES_VIGENCIA,
					aviso: LEGALES_AVISO,
					titulo: doc.titulo,
					cuerpo: doc.cuerpo
				},
				200
			);
		}
	});
}

const AceptarInput = v.object({
	acepta_terminos: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'acepta_terminos: tenés que aceptar los términos')
	),
	mayor_13: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'mayor_13: tenés que declarar que tenés 13 años o más')
	)
});

// Guarda la aceptación de la versión vigente para la sesión actual.
const aceptarHandler = handler({
	body: AceptarInput,
	handler: async (c, { body }) => {
		void body;
		const me = usuarioDe(c);
		await orm()
			.update(users)
			.set({ terminosVersion: LEGALES_VERSION, terminosAt: new Date() })
			.where(eq(users.id, me.userId));
		return c.json({ aceptado: true, version: LEGALES_VERSION }, 200);
	}
});

export function legalesRoutes(): Hono {
	const app = new Hono();
	app.get('/terminos', ...docHandler('terminos'));
	app.get('/privacidad', ...docHandler('privacidad'));
	app.get('/normas', ...docHandler('normas'));
	app.post('/me/terminos', exigirOrigen, requerirSesion, ...aceptarHandler);
	return app;
}
