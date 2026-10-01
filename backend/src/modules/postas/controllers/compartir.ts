// TYPE: Functional
// ROLE: Endpoint GET /compartir/postas/:id (tarjeta Open Graph pública).
// RESPONSIBILITY: Devolver HTML mínimo con og:title/og:image/og:url y redirección al cliente.
// MAIN OPERATION: compartirHandler sirve la tarjeta (la ruta la pone routes.ts).

import { postaDetallePorId } from '../services/store.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Escapa texto para atributo/contenido HTML (la tarjeta refleja título y cuerpo del autor).
function esc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Tarjeta OG mínima: los rastreadores leen las etiquetas; un navegador
// real salta al cliente con el meta refresh. Siempre se sirve el mismo
// HTML (rastreador o ?vista=previa no cambian nada: mínimo decidido).
// PRIV-01 inexistente: pública = vigente no borrada (postaDetallePorId);
// borrada, vencida o inexistente da tarjeta genérica con 404, sin filtrar el título.
// No cuenta vista ni difunde: lee directo sin verPosta/registrarVista.
function tarjeta(
	url: string,
	destino: string,
	titulo: string,
	descripcion: string,
	foto: string | null,
	estado: 200 | 404
): { html: string; estado: 200 | 404 } {
	const imagen = `<meta property="og:image" content="${esc(foto ?? `${new URL(url).origin}/social.svg`)}" />`;
	const html =
		'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />' +
		`<title>${esc(titulo)}</title>` +
		`<meta property="og:title" content="${esc(titulo)}" />` +
		`<meta property="og:description" content="${esc(descripcion)}" />` +
		imagen +
		`<meta property="og:url" content="${esc(url)}" />` +
		'<meta property="og:type" content="article" />' +
		`<meta http-equiv="refresh" content="0;url=${esc(destino)}" />` +
		'</head><body>' +
		`<p><a href="${esc(destino)}">${esc(titulo)}</a></p>` +
		'<script>location.replace(document.querySelector("a").href);</script>' +
		'</body></html>';
	return { html, estado };
}

export const compartirHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const base = new URL(c.req.url);
		const url = `${base.origin}/compartir/postas/${params.id}`;
		const destino = `/postas/${params.id}`;
		const r = await postaDetallePorId(params.id);
		// CA-POST-22-02: solo la posta pública muestra su título; cualquier
		// visibilidad restringida (seguidores, cercanos, grupo, solo_yo) da la
		// tarjeta genérica sin filtrar nada, igual que borrada/vencida.
		const { postaEsPublica } = await import('../../privacidad/visibilidad.ts');
		if (!r || !postaEsPublica((r as { visibilidad?: string }).visibilidad)) {
			const t = tarjeta(url, destino, 'Posta', 'Esa posta no existe o ya no está vigente.', null, 404);
			c.header('Cache-Control', 'public, max-age=60');
			return c.html(t.html, 404);
		}
		const t = tarjeta(
			url,
			destino,
			r.titulo,
			(r.cuerpo || '').slice(0, 200) || r.titulo,
			r.foto,
			200
		);
		c.header('Cache-Control', 'public, max-age=300');
		return c.html(t.html, 200);
	},
});
