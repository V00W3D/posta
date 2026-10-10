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
						'Proyecto individual: Kanban de flujo continuo, sin sprints. Tres columnas (Por hacer, En curso y Terminado) con límite de una tarjeta en curso. Cada tarjeta trae ocho propiedades: identificador, unidad de trabajo, historia de usuario relacionada, prioridad, fecha, horas, puntos y estado. Hay tres tipos de tarjeta: HU (una por historia de usuario, con horas y puntos sumados de sus HD), HU-A (flujo del panel admin, sin costo propio porque cuelga de HU-11) y HD (trabajo verificable, generadas del registro real con bun scripts/gen-tablero.ts). Cada endpoint da dos HD: HDB (backend) y HDF (grupo de componentes del frontend que lo consume). Fórmula de horas de cada HD: puntos por carga (lectura 1, escritura 2, administración 3) multiplicados por la tarifa horaria (95 h de exigencia normativa divididas por los puntos totales del tablero); el resultado se redondea a 0.05 h (3 minutos) y la diferencia de redondeo se compensa en las tarjetas de mayor carga, así el total cierra exacto en 95.0 h. Los puntos TJ del póker (66, sección 7.3) son otra técnica con otro propósito —estimar— y no se subdividen a posteriori.'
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
						'Una tarjeta por cada parte del frontend, atada a su historia de usuario. Las horas y los puntos de cada HU son la suma de sus HD (ver 8.5); donde dice Transversal la parte cruza varias historias.'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hu',
					cabeza: ['ID', 'Parte del frontend', 'Historia', 'Prioridad', 'Fecha', 'Horas (suma HD)', 'Puntos (suma HD)', 'Estado'],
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
						'Una tarjeta por cada flujo del panel /admin. Todas cuelgan de HU-11 y reutilizan sus endpoints, así que no llevan horas ni puntos propios: el costo ya está contado en HU-11 y en sus HD.'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hua',
					cabeza: ['ID', 'Flujo admin', 'Historia', 'Prioridad', 'Fecha', 'Horas', 'Puntos', 'Estado'],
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
						'318 tarjetas HD (159 HDB de backend + 159 HDF de frontend, una pareja por cada entrada del cliente generado en src/lib/core/rutas.ts), verificadas contra el Anexo B. Prioridad: Alta para administración y escrituras POST, Media para el resto. Fechas de flujo continuo entre el 16/09 y el 09/10/2026. Puntos: 532 en total; tarifa 0.1786 h por punto; total exacto 95.0 h (ver fórmula en 8.1).'
				},
				{
					tipo: 'tabla',
					id: 'tablero-hd',
					cabeza: ['ID', 'Unidad de trabajo', 'Historia', 'Prioridad', 'Fecha', 'Horas', 'Puntos', 'Estado'],
					leyenda: 'Tarjetas HD: 318 (159 parejas back+front), todas terminadas, 95.0 h en total.',
					orientation: 'landscape',
					rows: HD_ROWS
				}
			]
		}
	]
};
