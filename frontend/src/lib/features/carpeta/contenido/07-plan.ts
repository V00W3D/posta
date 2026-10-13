// Plan de Trabajo — Scrum adaptado a proyecto individual (sin dailies), cronograma,
// estimación con cuatro técnicas, Gantt y seguimiento.

import type { Seccion } from './tipos';
import { ESTIMACION, METRICAS } from './metricas';

/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '7',
	title: 'Plan de Trabajo',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-scrum',
			numero: '7.1',
			title: 'Método: Scrum adaptado a proyecto individual',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El tribunal exige Scrum, adaptado a un proyecto de un solo integrante: el autor asume a la vez los roles de desarrollador y de dueño del producto (prioriza el backlog). Se trabaja por sprints de una semana con tres eventos: planificación (se eligen las tarjetas del sprint desde el backlog del capítulo 8), revisión (demo sobre la aplicación real) y retrospectiva (qué ajustar del proceso). Las dailies no se hacen: sin equipo con quien sincronizar, son ceremonia sin valor. Cada tarjeta trae seis propiedades: identificador, unidad de trabajo, historia de usuario relacionada, prioridad, puntos de historia y estado.'
				}
			]
		},
		{
			id: 'cronograma-hitos',
			numero: '7.2',
			title: 'Cronograma por hitos',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cronograma reconstruido con git log (commits por día con actividad). Las horas por etapa son estimación del autor, pendiente de confirmar según la guía; contrastadas con las 95 h reloj exigidas. horas reales a confirmar con bitácora del alumno.'
				},
				{
					tipo: 'tabla',
					id: 'cronograma',
					cabeza: ['Etapa', 'Fechas (actividad en git)', 'Entregable', 'Horas (estimación pendiente)'],
					leyenda: 'Cronograma real por etapas (estimación del autor, pendiente de confirmar).',
					rows: [
						[
							'1. Modelo y base',
							'16–17/09/2026',
							'Esquema de base de datos: tablas, seed y migraciones',
							'20*'
						],
						[
							'2. API backend',
							'17–18/09/2026',
							'Auth + endpoints + verificación + envelopes',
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
							'Tests, tipos, lint, revisiones registradas como auditorías',
							'12*'
						],
						[
							'5. Carpeta y defensa',
							'19/09–13/10/2026',
							'Este documento + SPA estática preparada para empaquetado + defensa oral',
							'8*'
						]
					]
				}
			]
		},
		{
			id: 'estimacion',
			numero: '7.3',
			title: 'Estimación de esfuerzo y costo con cuatro técnicas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'PERT combina tres valores por etapa: optimista (O), más probable (M) y pesimista (P). La duración esperada es TE = (O + 4M + P) / 6. M coincide con la estimación del autor del cronograma.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-pert',
					cabeza: ['Etapa', 'O', 'M', 'P', 'TE'],
					leyenda: 'PERT por etapas (horas).',
					rows: [
						['1. Modelo y base', '14', '20', '30', '20,7'],
						['2. API backend', '22', '30', '44', '31,0'],
						['3. Cliente web', '18', '25', '38', '26,0'],
						['4. Calidad y auditoría', '8', '12', '20', '12,7'],
						['5. Carpeta y defensa', '6', '8', '14', '8,7'],
						['Total', '—', '—', '—', '99,1']
					]
				},
				{
					tipo: 'parrafo',
					texto: 'PERT totaliza 99 h. A la tarifa de referencia de 8 USD/h, el costo es USD 792.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Planning póker estima esfuerzo relativo con puntos de historia (Fibonacci) y convierte con la velocidad del equipo. Se usa el perfil Mid: 20 puntos por semana y 2,0 h por punto.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-poker',
					cabeza: ['Historia de usuario', 'Puntos'],
					leyenda: 'Historias de Posta con puntos de historia.',
					rows: [
						['Registro, login, sesiones y segundo factor', '8'],
						['Publicación por canales con validación de mercado', '8'],
						['Feed, filtros y búsqueda viva', '8'],
						['Mensajes directos y encuentros', '5'],
						['Grupos y solicitudes', '5'],
						['Notificaciones', '3'],
						['Perfil, reputación y red', '3'],
						['Ajustes, cuenta y exportación de datos', '5'],
						['Administración, moderación y auditoría', '8'],
						['Carpeta web y PDF', '5'],
						['Tests, calidad y correcciones', '5'],
						['Despliegue, seed y documentación', '3'],
						['Total', `${ESTIMACION.puntosHistoria}`]
					]
				},
				{
					tipo: 'parrafo',
					texto: `66 puntos × 2,0 h = 132 h, más 15 % de contingencia = 152 h. Costo: USD 1216.`
				},
				{
					tipo: 'parrafo',
					texto:
						'Puntos de función mide el tamaño funcional: entradas (EE), salidas (SE), consultas (CE), archivos internos (AI) e interfaces externas (IE). Pesos simples de la cátedra.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-pf',
					cabeza: ['Tipo', 'Cantidad', 'Peso', 'PF'],
					leyenda: 'Puntos de función de Posta.',
					rows: [
						['EE', '12', '3', '36'],
						['SE', '8', '4', '32'],
						['CE', '6', '3', '18'],
						['AI', '12', '7', '84'],
						['IE', '2', '5', '10'],
						['Total', '—', '—', `${ESTIMACION.puntosFuncion}`]
					]
				},
				{
					tipo: 'parrafo',
					texto: `180 PF a 10 PF por mes dan 18 meses; a 176 h por mes son 3168 h. Costo directo: 180 × USD 40 = USD 7200.`
				},
				{
					tipo: 'parrafo',
					texto:
						'La estimación análoga compara con un proyecto previo similar. FLUXX, TFI de gestión del mismo plan, totalizó 95 h en 3 sprints. Posta agrega chat, segundo factor y carpeta web: ajuste +5 %.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-analoga',
					cabeza: ['Proyecto', 'Horas base', 'Ajuste', 'Horas'],
					leyenda: 'Estimación análoga sobre FLUXX.',
					rows: [['FLUXX (TFI de gestión, 3 sprints)', '95', '+5 % por superficie adicional', '100']]
				},
				{
					tipo: 'parrafo',
					texto: 'Análoga: 100 h. Costo: USD 800.'
				},
				{
					tipo: 'tabla',
					id: 'estimacion-conciliacion',
					cabeza: ['Método', 'Horas', 'Costo (USD)'],
					leyenda: 'Costo total según cada técnica, a 8 USD/h.',
					rows: [
						['PERT', '99', '792'],
						['Planning póker', '152', '1216'],
						['Puntos de función', '3168', '7200'],
						['Análoga (FLUXX)', '100', '800']
					]
				},
				{
					tipo: 'parrafo',
					texto:
						'Los puntos de función usan parámetros industriales y dan una cota superior teórica. El rango de referencia es 99 a 152 h, o sea USD 792 a USD 1216, en línea con las 95 h exigidas.'
				},
				{
					tipo: 'parrafo',
					texto:
						'* Estimación del autor, pendiente de confirmar. Criterio: horas de foco por etapa inferidas de commits/diff por día; no deducibles solo de git log (que muestra 16/09–13/10/2026). horas reales a confirmar con bitácora del alumno.'
				}
			]
		},
		{
			id: 'gantt-seguimiento',
			numero: '7.4',
			title: 'Gantt, etapas y entregables',
			bloques: [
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
					leyenda: 'Etapas del cronograma con fechas de actividad en git.',
					fuente: 'Elaboración propia (fuente: git log).'
				},
				{
					tipo: 'tabla',
					id: 'sprints',
					cabeza: ['Sprint', 'Fechas', 'HU cerradas', 'Foco y evidencia en git'],
					leyenda: 'Sprints semanales reconstruidos de git log (commits por semana y área).',
					rows: [
						['S1', '16–22/09/2026', '— (fundación)', 'Esqueleto, base de datos, CI: 39 commits backend, 17 frontend'],
						['S2', '23–29/09/2026', 'HU-02, HU-03, HU-04, HU-05, HU-07', 'Feed y publicación: 279 commits frontend, 165 backend'],
						['S3', '30/09–06/10/2026', 'HU-01, HU-06, HU-08, HU-09, HU-12', 'Cuenta y social: pico AUTH (65 commits), grupos, mensajes, admin'],
						['S4', '07–13/10/2026', 'HU-10, HU-11', 'Moderación, rework canónico a 129 rutas y carpeta: 53 commits carpeta']
					]
				},
				{
					tipo: 'parrafo',
					texto: `Total estimación: 95 h reloj, en línea con la exigencia normativa de ${METRICAS.horasTfiExigidas} h — pendiente de confirmar con bitácora. Seguimiento académico: mínimo ${METRICAS.seguimientosMinimos} instancias con tutor por pps.tfi.tup@frt.utn.edu.ar — fechas: primera visita 21/10/2026, resto a coordinar con la tutora].`
				},
				{
					tipo: 'parrafo',
					texto:
						'Registro de requisitos y seguimiento: el archivo tasks.md en la raíz del repositorio es el registro vivo de requisitos (historias, decisiones de diseño, criterios de aceptación) y de horas estimadas por tarea (épicas FUND, AUTH, PERF, MAPA y DOC); este cronograma resume sus fechas de actividad en git.'
				}
			]
		}
	]
};
