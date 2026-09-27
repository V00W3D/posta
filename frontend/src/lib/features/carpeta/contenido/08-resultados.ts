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
				[
					'OE-01 API con auth y CRUD',
					`${METRICAS.endpoints} endpoints montados en utils/routes.rs::all_routes()`,
					'Cumplido'
				],
				[
					'OE-02 Ubicación verificada',
					'GET /zona/verificar y GET /zonas en all_routes(); punto contra polígono SMT y catálogo global',
					'Cumplido'
				],
				[
					'OE-03 Catálogo único',
					'GET /categorias y GET /plantillas/{categoria} en all_routes(); 7 categorías con plantillas de items',
					'Cumplido'
				],
				[
					'OE-04 Cliente instalable',
					'SPA estática lista para Tauri; empaquetado pendiente',
					'Parcial'
				],
				[
					'OE-05 Verificación automatizada',
					`${METRICAS.testsFrontend} + ${METRICAS.testsBackend} tests y pipeline en verde al ${METRICAS.fechaMedicion}`,
					'Cumplido'
				]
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
						'Agente IA (voz y visión): transcripción local con Candle/Whisper tiny (POST /voz/transcribir) ya funcional; agente y visión pendientes, tablas posta_borradores reservadas.',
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
