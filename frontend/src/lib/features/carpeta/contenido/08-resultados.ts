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
					`${METRICAS.endpoints} endpoints Hono (auth, postas, admin, salud, OpenAPI)`,
					'Cumplido'
				],
				[
					'OE-02 Ubicación verificada',
					'GET /zona/verificar y GET /zonas; punto contra polígono y catálogo global',
					'Cumplido'
				],
				[
					'OE-03 Catálogo único',
					'GET /categorias y GET /plantillas/{categoria}; categorías con plantillas de items',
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
						'Agente IA (voz y visión): pendiente; solo las tablas posta_borradores y posta_borrador_mensajes quedan reservadas, sin endpoints de borradores ni de voz.',
						'Empaquetado instalable y publicación.',
						'Verificación de email en el cliente y paginación del listado (hoy limitado a 50).'
					]
				}
			]
		}
	]
};
