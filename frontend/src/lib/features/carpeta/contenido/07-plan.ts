// Plan de Trabajo — cronograma real desde git log + Gantt + horas.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '7',
	titulo: 'Plan de Trabajo',
	bloques: [
		{
			tipo: 'parrafo',
			texto: 'Cronograma reconstruido con git log (commits por día con actividad). Las horas por etapa son estimación declarada como tal, contrastada con las 95 h reloj exigidas.'
		},
		{
			tipo: 'tabla',
			cabeza: ['Etapa', 'Fechas (actividad en git)', 'Entregable', 'Horas est.'],
			leyenda: 'Tabla 7 — Cronograma real por etapas.',
			filas: [
				['1. Modelo y base', '16–17/09/2026', 'Schema PostgreSQL: 15 tablas, vistas, triggers, seed', '20'],
				['2. API backend', '17–18/09/2026', 'Auth + 11 endpoints + verificación + envelopes', '30'],
				['3. Cliente web', '16–18/09/2026', 'Cartelera, publicación, filtros, mapa, estados', '25'],
				['4. Calidad y auditoría', '18–19/09/2026', 'Tests, tipos, lint, 2 auditorías externas aplicadas', '12'],
				['5. Carpeta y defensa', '[COMPLETAR]', 'Este documento + demo instalable + defensa oral', '8']
			]
		},
		{
			tipo: 'figura',
			svg: 'gantt',
			leyenda: 'Figura 4 — Diagrama de Gantt por etapas.',
			fuente: 'Elaboración propia (fuente: git log).'
		},
		{
			tipo: 'parrafo',
			texto: `Total estimado: 95 h reloj, en línea con la exigencia normativa de ${METRICAS.horasTfiExigidas} h. Seguimiento académico: mínimo ${METRICAS.seguimientosMinimos} instancias con tutor por pps.tfi.tup@frt.utn.edu.ar — fechas: [COMPLETAR: turno 1, turno 2, turno 3].`
		}
	]
};
