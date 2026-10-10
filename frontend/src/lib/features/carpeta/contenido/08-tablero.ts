// Tablero Kanban — capítulo 8: método, tarjetas TJ (agregados del póker),
// HU (partes del frontend), HU-A (flujos admin) y HD (un endpoint por tarjeta,
// generadas del registro real). TJ-16 (defensa oral) sigue en curso.

import type { Seccion } from './tipos';
import { HD_ROWS, HU_ROWS, HUA_ROWS } from './tablero-cards';

/** Símbolo exportado `SECCION_TABLERO`. */
export const SECCION_TABLERO: Seccion = {
	id: 'tablero',
	numero: '8',
	title: 'Tablero Kanban',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-tablero',
			numero: '8.1',
			title: 'Método y reglas del tablero',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Proyecto individual: Kanban de flujo continuo, sin sprints. Tres columnas (Por hacer, En curso y Terminado) con límite de una tarjeta en curso. Cada tarjeta trae seis propiedades: identificador, unidad de trabajo, historia de usuario relacionada, prioridad, puntos y estado. Hay tres tipos de tarjeta: TJ (unidad de trabajo estimada con Planning Póker en la sección 7.3), HU (parte del frontend, una por historia de usuario) y HD (un endpoint por tarjeta, generadas del registro real con bun scripts/gen-tablero.ts). Los puntos TJ salen del póker (66 en total); los puntos HD usan una regla de seguimiento explícita —1 lectura, 2 escritura, 3 administración— y cada HU suma los puntos de sus HD. Son dos técnicas distintas con propósitos distintos: estimar (TJ) y seguir el avance (HD); no se subdivide el póker a posteriori.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Al cierre solo queda en curso TJ-16 (defensa oral). Todo lo demás está terminado y verificado contra la aplicación real.'
				}
			]
		},
		{
			id: 'tarjetas-tj',
			numero: '8.2',
			title: 'Tarjetas TJ: unidades de trabajo',
			bloques: [
				{
					tipo: 'tabla',
					id: 'tablero-tj',
					cabeza: ['ID', 'Unidad de trabajo', 'Historia', 'Prioridad', 'Puntos', 'Estado'],
					leyenda: 'Tarjetas TJ: 15 terminadas, 1 en curso (66 puntos de póker).',
					rows: [
						['TJ-01', 'Registro, login, sesiones y segundo factor', 'HU-01', 'Alta', '8', 'Terminado'],
						['TJ-02', 'Publicación por canales con validación de mercado', 'HU-02', 'Alta', '8', 'Terminado'],
						['TJ-03', 'Feed, filtros y búsqueda viva', 'HU-03', 'Alta', '8', 'Terminado'],
						['TJ-04', 'Reacciones, adhesiones, guardados y encuestas', 'HU-04', 'Media', '—', 'Terminado'],
						['TJ-05', 'Comentarios en hilos', 'HU-05', 'Media', '—', 'Terminado'],
						['TJ-06', 'Resolución, edición y baja propia', 'HU-06', 'Media', '—', 'Terminado'],
						['TJ-07', 'Mensajes directos y encuentros', 'HU-08', 'Alta', '5', 'Terminado'],
						['TJ-08', 'Grupos y solicitudes', 'HU-09', 'Media', '5', 'Terminado'],
						['TJ-09', 'Notificaciones', 'Transversal (HU-02 a HU-09)', 'Media', '3', 'Terminado'],
						['TJ-10', 'Perfil, reputación y red', 'HU-07', 'Media', '3', 'Terminado'],
						['TJ-11', 'Ajustes, cuenta y exportación de datos', 'HU-12', 'Media', '5', 'Terminado'],
						['TJ-12', 'Administración, moderación y auditoría', 'HU-10, HU-11', 'Alta', '8', 'Terminado'],
						['TJ-13', 'Carpeta web y PDF', 'Transversal', 'Media', '5', 'Terminado'],
						['TJ-14', 'Tests, calidad y correcciones', 'Transversal', 'Alta', '5', 'Terminado'],
						['TJ-15', 'Despliegue, seed y documentación', 'Transversal', 'Media', '3', 'Terminado'],
						['TJ-16', 'Defensa oral', 'Transversal', 'Alta', '—', 'En curso']
					]
				}
			]
		},
		{
			id: 'tarjetas-hu',
			numero: '8.3',
			title: 'Tarjetas HU: partes del frontend',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Una tarjeta por cada parte del frontend, atada a su historia de usuario. Los puntos de cada HU son la suma de los puntos HD de su historia (ver 8.5); donde dice Transversal la parte cruza varias historias.'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hu',
					cabeza: ['ID', 'Parte del frontend', 'Historia', 'Prioridad', 'Puntos (suma HD)', 'Estado'],
					leyenda: 'Tarjetas HU: 12 partes del frontend, todas terminadas.',
					rows: HU_ROWS
				}
			]
		},
		{
			id: 'tarjetas-hua',
			numero: '8.4',
			title: 'Tarjetas HU-A: flujos del panel admin',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Una tarjeta por cada flujo del panel /admin. Todas cuelgan de HU-11 y reutilizan sus endpoints, así que no llevan puntos propios: el costo ya está contado en HU-11 y en sus HD.'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hua',
					cabeza: ['ID', 'Flujo admin', 'Historia', 'Prioridad', 'Puntos', 'Estado'],
					leyenda: 'Tarjetas HU-A: 8 flujos del panel admin, todos terminados.',
					rows: HUA_ROWS
				}
			]
		},
		{
			id: 'tarjetas-hd',
			numero: '8.5',
			title: 'Tarjetas HD: un endpoint por tarjeta',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'159 tarjetas HD, una por cada entrada del cliente generado (src/lib/core/rutas.ts), verificada contra el Anexo B. Prioridad: Alta para administración y escrituras POST, Media para el resto. Puntos de seguimiento: 1 lectura, 2 escritura, 3 administración (273 en total).'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hd',
					cabeza: ['ID', 'Endpoint', 'Historia', 'Prioridad', 'Puntos', 'Estado'],
					leyenda: 'Tarjetas HD: 159 endpoints, todos terminados.',
					orientation: 'landscape',
					rows: HD_ROWS
				}
			]
		}
	]
};
