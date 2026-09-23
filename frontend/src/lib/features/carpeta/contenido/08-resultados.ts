// Resultados — objetivos → evidencia, esperados y riesgos/futuro.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '8',
	titulo: 'Resultados',
	bloques: [
		{
			tipo: 'parrafo',
			texto: 'Cada objetivo específico de la sección 2 se verifica contra su evidencia:'
		},
		{
			tipo: 'tabla',
			id: 'objetivos-verificados',
			cabeza: ['Objetivo', 'Evidencia', 'Estado'],
			leyenda: 'Objetivos verificados.',
			filas: [
				['OE-01 API con auth y CRUD', `${METRICAS.endpoints} endpoints montados en utils/routes.rs::all_routes()`, 'Cumplido'],
				['OE-02 Ubicación verificada', '[COMPLETAR: endpoint /zona/verificar no está en all_routes(); verificar en código antes de afirmar]', 'Pendiente'],
				['OE-03 Catálogo único', '[COMPLETAR: GET /categorias no está en all_routes(); verificar en código antes de afirmar]', 'Pendiente'],
				['OE-04 Cliente instalable', 'SPA estática lista para Tauri; empaquetado pendiente', 'Parcial'],
				['OE-05 Verificación automatizada', `${METRICAS.testsFrontend} + ${METRICAS.testsBackend} tests y pipeline en verde al ${METRICAS.fechaMedicion}`, 'Cumplido']
			]
		}
	],
	subsecciones: [
		{
			id: 'riesgos-futuro',
			numero: '8.1',
			titulo: 'Riesgos, limitaciones y trabajo futuro',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Agente IA (voz y visión con Candle): tablas posta_borradores ya reservadas; modelos a definir.',
						'ABM administrativo y edición de postas (ver matriz de cumplimiento en 4.4).',
						'Empaquetado Tauri desktop/móvil y publicación.',
						'Mensajería entre vecinos y verificación de email.',
						'Paginación del listado (hoy limitado a 50) y caché de zonas en memoria.'
					]
				}
			]
		}
	]
};
