// Anexo — gráficos, diagramas y esquemas del proyecto.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ANEXO`. */
export const SECCION_ANEXO: Seccion = {
	id: 'anexo-a',
	numero: '12',
	title: 'Anexo',
	bloques: [
		{ tipo: 'apendice', label: '', titulo: 'Diagramas y esquemas' },
		{
			tipo: 'parrafo',
			texto:
				'Este anexo reúne los diagramas de casos de uso, los diagramas entidad-relación y el cronograma del proyecto. Los DER muestran tablas, claves y relaciones: cada vínculo indica 1:1 o 1:N, el extremo 1 queda en la tabla padre y el N en la tabla hija. Las tablas asociativas resuelven las relaciones N:N.'
		},
		{ tipo: 'figura', id: 'fig-usecase-general', svg: 'usecase-general', leyenda: 'Casos de uso generales de Posta por módulo y actor.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-identidad', svg: 'usecase-identidad', leyenda: 'Casos de uso del módulo Identidad.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-publicacion', svg: 'usecase-publicacion', leyenda: 'Casos de uso del módulo Publicación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-feed', svg: 'usecase-feed', leyenda: 'Casos de uso del módulo Feed y búsqueda.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-interaccion', svg: 'usecase-interaccion', leyenda: 'Casos de uso del módulo Interacción.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-conversacion', svg: 'usecase-conversacion', leyenda: 'Casos de uso del módulo Conversación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-red', svg: 'usecase-red', leyenda: 'Casos de uso del módulo Red y vínculos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-grupos', svg: 'usecase-grupos', leyenda: 'Casos de uso del módulo Grupos y roles.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-moderacion', svg: 'usecase-moderacion', leyenda: 'Casos de uso del módulo Moderación y auditoría.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-users', svg: 'der-identidad-users', leyenda: 'DER — identidad: usuarios y catálogos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-perfil', svg: 'der-identidad-perfil', leyenda: 'DER — identidad: perfil y ajustes.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad-sesiones', svg: 'der-identidad-sesiones', leyenda: 'DER — identidad: sesiones y tokens.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-postas', svg: 'der-contenido-postas', leyenda: 'DER — contenido: publicaciones y medios.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-feed', svg: 'der-contenido-feed', leyenda: 'DER — contenido: feed, vistas y encuestas.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-mensajes', svg: 'der-contenido-mensajes', leyenda: 'DER — contenido: comentarios y reacciones.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido-interaccion', svg: 'der-contenido-interaccion', leyenda: 'DER — contenido: interacciones y asistencia.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-social-conversaciones', svg: 'der-social-conversaciones', leyenda: 'DER — social: conversaciones y tratos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-social-red', svg: 'der-social-red', leyenda: 'DER — social: vínculos, avisos y reputación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-moderacion-reportes', svg: 'der-moderacion-reportes', leyenda: 'DER — moderación: reportes.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-moderacion-juicios', svg: 'der-moderacion-juicios', leyenda: 'DER — moderación: juicios y veredictos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-sistema', svg: 'der-sistema', leyenda: 'DER — sistema: contadores, auditoría y jobs.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-gantt-hu', svg: 'gantt', leyenda: 'Gantt del sprint único con las 25 historias de usuario.', fuente: 'Elaboración propia (registro de trabajo y Sprint Backlog).' }
	]
};
