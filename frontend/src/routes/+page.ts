// TYPE: Functional
// ROLE: Raíz del sitio sin contenido: redirige a /inicio (UI-01).
// RESPONSIBILITY: Redirigir toda visita a / hacia /inicio.
// MAIN OPERATION: load lanza redirect 307 a /inicio con y sin sesión.
import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// La raíz no se prerenderiza: el hosting sirve index.html (fallback SPA)
// y el load redirige en el cliente antes de montar, sin parpadeo.
export const prerender = false;

// Propósito: redirige a /inicio reemplazando el historial (los redirect de
// load nunca crean entrada: Atrás no vuelve a /); ignora query y sesión.
// Si esto no redirige, la ruta queda sin contenido visible.
export const load: PageLoad = () => {
	redirect(307, '/inicio');
};
