// Plan de Trabajo — cronograma real desde git log + Gantt + horas.

import type { Seccion } from './tipos';
import { ESTIMACION, METRICAS } from './metricas';

/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '7',
	title: 'Plan de Trabajo',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Cronograma reconstruido con git log (commits por día con actividad). Las horas por etapa son estimación del autor, pendiente de confirmar según la guía; contrastadas con las 95 h reloj exigidas. [COMPLETAR: horas reales según bitácora del alumno].'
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
					'Schema PostgreSQL: tablas, seed y migraciones Drizzle',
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
					'Cartelera, publicación, filtros, estados',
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
					'[COMPLETAR]',
					'Este documento + SPA estática preparada para empaquetado + defensa oral',
					'8*'
				]
			]
		},
		{
			tipo: 'subtitulo',
			texto: 'Estimación de esfuerzo y costo con cuatro técnicas'
		},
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
			texto: `PERT totaliza 99\u00a0h. A la tarifa de referencia de 8\u00a0USD/h, el costo es USD\u00a0792.`
		},
		{
			tipo: 'parrafo',
			texto:
				'Planning póker estima esfuerzo relativo con puntos de historia (Fibonacci) y convierte con la velocidad del equipo. Se usa el perfil Mid: 20 puntos por semana y 2,0\u00a0h por punto.'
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
			texto: `66 puntos × 2,0\u00a0h = 132\u00a0h, más 15\u00a0% de contingencia = 152\u00a0h. Costo: USD\u00a01216.`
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
			texto: `180 PF a 10 PF por mes dan 18 meses; a 176\u00a0h por mes son 3168\u00a0h. Costo directo: 180 × USD\u00a040 = USD\u00a07200.`
		},
		{
			tipo: 'parrafo',
			texto:
				'La estimación análoga compara con un proyecto previo similar. FLUXX, TFI de gestión del mismo plan, totalizó 95\u00a0h en 3 sprints. Posta agrega chat, segundo factor y carpeta web: ajuste +5\u00a0%.'
		},
		{
			tipo: 'tabla',
			id: 'estimacion-analoga',
			cabeza: ['Proyecto', 'Horas base', 'Ajuste', 'Horas'],
			leyenda: 'Estimación análoga sobre FLUXX.',
			rows: [['FLUXX (TFI de gestión, 3 sprints)', '95', '+5\u00a0% por superficie adicional', '100']]
		},
		{
			tipo: 'parrafo',
			texto: `Análoga: 100\u00a0h. Costo: USD\u00a0800.`
		},
		{
			tipo: 'tabla',
			id: 'estimacion-conciliacion',
			cabeza: ['Método', 'Horas', 'Costo (USD)'],
			leyenda: 'Costo total según cada técnica, a 8\u00a0USD/h.',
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
				'Los puntos de función usan parámetros industriales y dan una cota superior teórica. El rango de referencia es 99 a 152\u00a0h, o sea USD\u00a0792 a USD\u00a01216, en línea con las 95\u00a0h exigidas.'
		},
		{
			tipo: 'parrafo',
			texto:
				'* Estimación del autor, pendiente de confirmar. Criterio: horas de foco por etapa inferidas de commits/diff por día; no deducibles solo de git log (que muestra 16–19/09/2026). [COMPLETAR: horas reales según bitácora del alumno].'
		},
		{
			tipo: 'figura',
			id: 'fig-gantt',
			svg: 'gantt',
			leyenda: 'Diagrama de Gantt por etapas.',
			fuente: 'Elaboración propia (fuente: git log).'
		},
		{
			tipo: 'parrafo',
			texto: `Total estimación: 95 h reloj, en línea con la exigencia normativa de ${METRICAS.horasTfiExigidas} h — pendiente de confirmar con bitácora. Seguimiento académico: mínimo ${METRICAS.seguimientosMinimos} instancias con tutor por pps.tfi.tup@frt.utn.edu.ar — fechas: [COMPLETAR: turno 1, turno 2, turno 3].`
		},
		{
			tipo: 'parrafo',
			texto:
				'Las cuatro técnicas de estimación de la cátedra (Politi, 2025) se aplican al proyecto terminado en la subsección 7.1. Cada una tasa el costo total con sus propios parámetros.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Registro de requisitos y seguimiento: el archivo tasks.md en la raíz del repositorio es el registro vivo de requisitos (historias, decisiones de diseño, criterios de aceptación) y de horas estimadas por tarea (épicas FUND, AUTH, PERF, MAPA y DOC); este cronograma resume sus fechas de actividad en git.'
		}
	]
};
