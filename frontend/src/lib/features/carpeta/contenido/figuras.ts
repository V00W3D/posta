/* TYPE: Declarative/Data
 * ROLE: Re-export de SVGs generados por pipeline carpeta:diagramas.
 * RESPONSIBILITY: Expone FIGURAS desde assets generados, sin SVG manual.
 * DEFINES: FIGURAS (16 piezas: 15 diagramas Mermaid + tira de emojis del catalogo real).
 */
import contexto from '$lib/assets/carpeta/diagramas/contexto.svg?raw';
import contenedores from '$lib/assets/carpeta/diagramas/contenedores.svg?raw';
import capas from '$lib/assets/carpeta/diagramas/capas.svg?raw';
import usecaseA from '$lib/assets/carpeta/diagramas/usecase-a.svg?raw';
import usecaseB from '$lib/assets/carpeta/diagramas/usecase-b.svg?raw';
import usecaseGeneral from '$lib/assets/carpeta/diagramas/usecase-general.svg?raw';
import usecaseIdentidad from '$lib/assets/carpeta/diagramas/usecase-identidad.svg?raw';
import usecasePublicacion from '$lib/assets/carpeta/diagramas/usecase-publicacion.svg?raw';
import usecaseFeed from '$lib/assets/carpeta/diagramas/usecase-feed.svg?raw';
import usecaseInteraccion from '$lib/assets/carpeta/diagramas/usecase-interaccion.svg?raw';
import usecaseConversacion from '$lib/assets/carpeta/diagramas/usecase-conversacion.svg?raw';
import usecaseRed from '$lib/assets/carpeta/diagramas/usecase-red.svg?raw';
import usecaseGrupos from '$lib/assets/carpeta/diagramas/usecase-grupos.svg?raw';
import usecaseModeracion from '$lib/assets/carpeta/diagramas/usecase-moderacion.svg?raw';
import auth from '$lib/assets/carpeta/diagramas/auth.svg?raw';
import authRotacion from '$lib/assets/carpeta/diagramas/auth-rotacion.svg?raw';
import publicar from '$lib/assets/carpeta/diagramas/publicar.svg?raw';
import resolver from '$lib/assets/carpeta/diagramas/resolver.svg?raw';
import ciclo from '$lib/assets/carpeta/diagramas/ciclo.svg?raw';
import verificacion from '$lib/assets/carpeta/diagramas/verificacion.svg?raw';
import pipeline from '$lib/assets/carpeta/diagramas/pipeline.svg?raw';
import canales from '$lib/assets/carpeta/diagramas/canales.svg?raw';
import reacciones from '$lib/assets/carpeta/diagramas/reacciones.svg?raw';
import flowAuth from '$lib/assets/carpeta/diagramas/flow-auth.svg?raw';
import flowPublish from '$lib/assets/carpeta/diagramas/flow-publicar.svg?raw';
import flowModerate from '$lib/assets/carpeta/diagramas/flow-moderar.svg?raw';
import seqMessages from '$lib/assets/carpeta/diagramas/seq-mensajes.svg?raw';
import seqModeration from '$lib/assets/carpeta/diagramas/seq-moderacion.svg?raw';
import derIdentidadUsers from '$lib/assets/carpeta/diagramas/der-identidad-users.svg?raw';
import derIdentidadPerfil from '$lib/assets/carpeta/diagramas/der-identidad-perfil.svg?raw';
import derIdentidadSesiones from '$lib/assets/carpeta/diagramas/der-identidad-sesiones.svg?raw';
import derContenidoPostas from '$lib/assets/carpeta/diagramas/der-contenido-postas.svg?raw';
import derContenidoFeed from '$lib/assets/carpeta/diagramas/der-contenido-feed.svg?raw';
import derContenidoMensajes from '$lib/assets/carpeta/diagramas/der-contenido-mensajes.svg?raw';
import derContenidoInteraccion from '$lib/assets/carpeta/diagramas/der-contenido-interaccion.svg?raw';
import derSocialConversaciones from '$lib/assets/carpeta/diagramas/der-social-conversaciones.svg?raw';
import derSocialRed from '$lib/assets/carpeta/diagramas/der-social-red.svg?raw';
import derModeracionReportes from '$lib/assets/carpeta/diagramas/der-moderacion-reportes.svg?raw';
import derModeracionJuicios from '$lib/assets/carpeta/diagramas/der-moderacion-juicios.svg?raw';
import derSistema from '$lib/assets/carpeta/diagramas/der-sistema.svg?raw';
import gantt from '$lib/assets/carpeta/diagramas/gantt.svg?raw';

/** Símbolo exportado `FIGURAS`. */
export const FIGURAS: Record<string, string> = {
	contexto,
	contenedores,
	capas,
	usecaseA,
	usecaseB,
	'usecase-general': usecaseGeneral,
	'usecase-identidad': usecaseIdentidad,
	'usecase-publicacion': usecasePublicacion,
	'usecase-feed': usecaseFeed,
	'usecase-interaccion': usecaseInteraccion,
	'usecase-conversacion': usecaseConversacion,
	'usecase-red': usecaseRed,
	'usecase-grupos': usecaseGrupos,
	'usecase-moderacion': usecaseModeracion,
	auth,
	authRotacion,
	publicar,
	resolver,
	ciclo,
	verificacion,


	pipeline,
	canales,
	reacciones,
	flowAuth,
	flowPublish,
	flowModerate,
	seqMessages,
	seqModeration,



	'der-identidad-users': derIdentidadUsers,
	'der-identidad-perfil': derIdentidadPerfil,
	'der-identidad-sesiones': derIdentidadSesiones,
	'der-contenido-postas': derContenidoPostas,
	'der-contenido-feed': derContenidoFeed,
	'der-contenido-mensajes': derContenidoMensajes,
	'der-contenido-interaccion': derContenidoInteraccion,
	'der-social-conversaciones': derSocialConversaciones,
	'der-social-red': derSocialRed,
	'der-moderacion-reportes': derModeracionReportes,
	'der-moderacion-juicios': derModeracionJuicios,
	'der-sistema': derSistema,
	gantt,
};

/**
 * FIGURAS es una lista cerrada de SVGs estáticos generados por el pipeline
 * `carpeta:mmd` + `carpeta:svg` (Mermaid por CDN, sin entrada externa ni de usuario):
 * `{@html}` es seguro porque la fuente nunca es externa. Igual se verifica
 * en tests que ningún valor traiga `<script` ni atributos `on*`.
 */
