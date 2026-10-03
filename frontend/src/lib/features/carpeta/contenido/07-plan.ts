// Plan de Trabajo — cronograma real desde git log + Gantt + horas.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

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
					'Cartelera, publicación, filtros, mapa, estados',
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
				'Registro de requisitos y seguimiento: el archivo tasks.md en la raíz del repositorio es el registro vivo de requisitos (historias, decisiones de diseño, criterios de aceptación) y de horas estimadas por tarea (épicas FUND, AUTH, PERF, MAPA y DOC); este cronograma resume sus fechas de actividad en git.'
		}
	]
};
