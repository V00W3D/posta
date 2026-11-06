// Anexo A — gráficos, diagramas y esquemas del proyecto.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ANEXO`. */
export const SECCION_ANEXO: Seccion = {
	id: 'anexo-a',
	numero: '10',
	title: 'Anexo A',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Este anexo reúne los diagramas de casos de uso, los diagramas entidad-relación y el cronograma del proyecto.'
		},
		{ tipo: 'figura', id: 'fig-usecase-general', svg: 'usecase-general', leyenda: 'Casos de uso generales de Posta por módulo y actor.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-identidad', svg: 'usecase-identidad', leyenda: 'Casos de uso del módulo Identidad.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-publicacion', svg: 'usecase-publicacion', leyenda: 'Casos de uso del módulo Publicación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-feed', svg: 'usecase-feed', leyenda: 'Casos de uso del módulo Feed y búsqueda.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-interaccion', svg: 'usecase-interaccion', leyenda: 'Casos de uso del módulo Interacción.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-conversacion', svg: 'usecase-conversacion', leyenda: 'Casos de uso del módulo Conversación.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-red', svg: 'usecase-red', leyenda: 'Casos de uso del módulo Red y vínculos.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-usecase-moderacion', svg: 'usecase-moderacion', leyenda: 'Casos de uso del módulo Moderación y auditoría.', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-identidad', svg: 'der-identidad', leyenda: 'DER — dominio identidad (users, tokens, ajustes).', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-contenido', svg: 'der-contenido', leyenda: 'DER — dominio contenido (postas, interacciones, reportes, vistas).', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-social', svg: 'der-social', leyenda: 'DER — dominio social (vínculos, conversaciones, notificaciones y reputación).', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-moderacion', svg: 'der-moderacion', leyenda: 'DER — dominio moderación (reportes, juicios, veredictos y auditoría).', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-der-sistema', svg: 'der-sistema', leyenda: 'DER — dominio sistema (contadores, idempotencia, auditoría y jobs).', fuente: 'Elaboración propia.' },
		{ tipo: 'figura', id: 'fig-gantt-hu', svg: 'gantt', leyenda: 'Gantt del sprint único con las 23 historias de usuario.', fuente: 'Elaboración propia (registro de trabajo y Sprint Backlog).' }
	]
};
