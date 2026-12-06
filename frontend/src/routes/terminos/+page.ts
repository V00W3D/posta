// La página de normas se llamó «términos» y hay enlaces viejos con ese nombre:
// se redirige en vez de dar 404.
import { redirect } from '@sveltejs/kit';

/** Redirige /terminos a la página vigente de normas. */
export const load = (): never => redirect(307, '/normas');
