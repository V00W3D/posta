// Resumen Ejecutivo — problema, solución, alcance, resultado medido.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';
import { TECNOLOGIAS_EN_USO } from './tecnologias';

/** Símbolo exportado `SECCION_RESUMEN`. */
export const SECCION_RESUMEN: Seccion = {
	id: 'resumen',
	numero: '1',
	title: 'Resumen Ejecutivo',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'La información útil de un barrio circula por canales informales —grupos de mensajería, carteles en comercios, el boca en boca— que no ofrecen búsqueda, vigencia, verificación de ubicación ni estado. Posta es una cartelera hiperlocal verificada que centraliza esa información: cada publicación tiene categoría de un catálogo único, ubicación validada contra zonas publicadas y un ciclo de vida con resolución.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Se implementó una red social hiperlocal con mapa por parcelas: API REST en TypeScript (Bun, Hono, Drizzle, Valibot) con sesión en cookie HttpOnly única (tabla única de tokens, sin token en el cuerpo ni endpoint de refresco) y un cliente web como SPA estática con cartelera filtrable, publicación con mapa, ciudad por parcelas persistentes, grupos con caja compartida, categorías y verificación geográfica, sobre un modelo de datos PostgreSQL de 20 tablas con borrado lógico y rotación de sesiones con detección de robo.'
		},
		{
			tipo: 'lista',
			items: [
				`Alcance real: ${METRICAS.endpoints} endpoints, catálogo de categorías, zonas verificadas y sesiones con roles.`,
				`Medición al ${METRICAS.fechaMedicion}: ${METRICAS.testsFrontend} tests de frontend, ${METRICAS.testsBackend} de backend, pipeline de verificación en verde.`,
				`Tecnologías en uso: ${TECNOLOGIAS_EN_USO.length} (ver detalle en sección 5.1); piloto en una sola ciudad.`,
				'Limitaciones: sin agente de IA por voz o imagen, sin empaquetado instalable.'
			]
		},
		{
			tipo: 'parrafo',
			texto: `Palabras clave: cartelera hiperlocal, verificación geográfica, sesión por cookie HttpOnly, Svelte 5, TypeScript. Medición al ${METRICAS.fechaMedicion}: ${METRICAS.testsFrontend} tests frontend / ${METRICAS.testsBackend} backend, ${METRICAS.endpoints} endpoints, ${METRICAS.tablas} tablas, ${METRICAS.vistas} vistas, ${METRICAS.funcionesDb} funciones, ${METRICAS.triggersDb} triggers — pipeline en verde.`
		}
	]
};
