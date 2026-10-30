// Plan de Trabajo — Scrum adaptado, cronograma,
// estimación, Gantt y seguimiento.

import type { Seccion } from './tipos';
import { ESTIMACION, METRICAS } from './metricas';

/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '6',
	title: 'Plan de Trabajo',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-scrum',
			numero: '6.1',
			title: 'Método: Scrum adaptado a proyecto individual',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Scrum adaptado a un solo integrante: el autor asume los roles de desarrollo y de producto. Sprints de una semana con planificación, revisión sobre la aplicación y retrospectiva. Cada tarjeta trae identificador, unidad de trabajo, historia relacionada, prioridad, puntos y estado.'
				}
			]
		},
		{
			id: 'cronograma-hitos',
			numero: '6.2',
			title: 'Cronograma por hitos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cronograma por etapas, reconstruido del registro de trabajo. Las horas son estimación del autor: días con actividad × 3,5 h de foco medio, 95 h en total.'
				},
				{
					tipo: 'tabla',
					id: 'cronograma',
					cabeza: ['Etapa', 'Fechas', 'Entregable', 'Horas'],
					leyenda: 'Cronograma por etapas.',
					rows: [
						[
							'1. Modelo y base',
							'16–17/09/2026',
							'Modelo de datos y datos de prueba',
							'20*'
						],
						[
							'2. Servicio',
							'17–18/09/2026',
							'Cuentas, acceso y verificación',
							'30*'
						],
						[
							'3. Cliente web',
							'16–18/09/2026',
							'Red, publicación, filtros, estados',
							'25*'
						],
						[
							'4. Calidad y auditoría',
							'18–19/09/2026',
							'Revisión, corrección y cierre de cada historia',
							'12*'
						],
						[
							'5. Carpeta y defensa',
							'19/09–13/10/2026',
							'Esta documentación, la aplicación preparada para empaquetar y la defensa oral',
							'8*'
						]
					]
				}
			]
		},
		{
			id: 'estimacion',
			numero: '6.3',
			title: 'Esfuerzo y costo',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El esfuerzo estimado es de 95 h. A la tarifa de referencia de 8 USD/h, el costo es USD 760. Una estimación por tres valores, aplicada por etapa, arroja 99 h, equivalentes a USD 792.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-etapas',
					cabeza: ['Etapa', 'Horas'],
					leyenda: 'Esfuerzo por etapa.',
					rows: [
						['1. Modelo y base', '20'],
						['2. Servicio', '30'],
						['3. Interfaz', '25'],
						['4. Calidad y auditoría', '12'],
						['5. Carpeta y defensa', '8'],
						['Total', '95']
					]
				}
			]
		},
		{
			id: 'gantt-seguimiento',
			numero: '6.4',
			title: 'Gantt, etapas y entregables',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La {{figura:fig-gantt-hu}} distribuye las doce historias de usuario en los sprints en que se cerraron. Cada barra cubre la semana del sprint, no una duración individual medida en horas; así se conserva la trazabilidad con el registro de versiones sin atribuir una duración que ese registro no prueba.'
				},
				{
					tipo: 'figura',
					id: 'fig-gantt-hu',
					svg: 'gantt',
					leyenda: 'Gantt de las doce historias de usuario por sprint (S1: fundación; S2–S4: cierre de HU).',
					fuente: 'Elaboración propia (registro de trabajo y backlog del capítulo 8).'
				},
				{
					tipo: 'tabla',
					id: 'etapas-cronograma',
					cabeza: ['Etapa', 'Inicio', 'Fin', 'Días'],
					rows: [
						['Modelo y base', '16/09/2026', '17/09/2026', '2'],
						['API backend', '17/09/2026', '18/09/2026', '2'],
						['Cliente web', '16/09/2026', '18/09/2026', '3'],
						['Calidad y auditoría', '18/09/2026', '19/09/2026', '2'],
						['Carpeta y defensa', '19/09/2026', '13/10/2026', '25']
					],
					leyenda: 'Etapas del cronograma con su fecha de inicio y de cierre.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'tabla',
					id: 'sprints',
					cabeza: ['Sprint', 'Fechas', 'HU cerradas', 'Foco del sprint'],
					leyenda: 'Sprints semanales y foco de cada uno.',
					rows: [
						['S1', '16–22/09/2026', '— (fundación)', 'Fundación: modelo de datos, cuentas y estructura del servicio y de la interfaz'],
						['S2', '23–29/09/2026', 'HU-02, HU-03, HU-04, HU-05, HU-07', 'Feed y publicación: creador de documentos, canales y audiencia'],
						['S3', '30/09–06/10/2026', 'HU-01, HU-06, HU-08, HU-09, HU-12', 'Cuenta y vida social: acceso, grupos, mensajes y panel de administración'],
						['S4', '07–13/10/2026', 'HU-10, HU-11', 'Moderación y cierre de la carpeta']
					]
				},
								{
					tipo: 'tabla',
					id: 'hitos',
					cabeza: ['Hito', 'Fecha', 'Depende de'],
					leyenda: 'Hitos verificables y sus dependencias.',
					rows: [
						['Modelo de datos operativo', '17/09/2026', '—'],
						['API con auth y visibilidad', '18/09/2026', 'Modelo de datos'],
						['Feed y publicación en cuatro canales', '29/09/2026', 'API con auth'],
						['Moderación con Laya y auditoría', '06/10/2026', 'Feed y publicación'],
						['Carpeta PDF de 100 hojas', '13/10/2026', 'Todo lo anterior'],
						['Defensa oral en Mesa I', '23/11/2026', 'Carpeta aprobada por tutores'],
					]
				},
				{
					tipo: 'tabla',
					id: 'tablero-seguimiento',
					cabeza: ['Indicador', 'Valor al 13/10', 'Semáforo'],
					leyenda: 'Tablero de seguimiento.',
					rows: [
						['Avance del cronograma', '100 % de hitos 1–5 cumplidos', 'Verde'],
						['Presupuesto ejecutado', '95 h de 99 h PERT (96 %)', 'Verde'],
						['Riesgos materializados', '1 de 4 (cambio de alcance en canales, gestionado con migración)', 'Amarillo'],
					]
				},
{
					tipo: 'parrafo',
					texto: `Total: 95 h reloj definitivas (27 días × ~3.5 h de foco), en línea con la exigencia normativa de ${METRICAS.horasTfiExigidas} h.`
				},
				{
					tipo: 'parrafo',
					texto:
						'Registro de requisitos y seguimiento: el tablero del capítulo 8 es el registro vivo de requisitos (historias, decisiones de diseño, criterios de aceptación) y de horas estimadas por tarea; este cronograma resume sus fechas de actividad.'
				}
			]
		}
	]
};
