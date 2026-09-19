// Resumen Ejecutivo — problema, solución, alcance, resultado medido.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

export const SECCION_RESUMEN: Seccion = {
	id: 'resumen',
	numero: '1',
	titulo: 'Resumen Ejecutivo',
	bloques: [
		{
			tipo: 'parrafo',
			texto: 'La información útil de un barrio circula por canales informales —grupos de mensajería, carteles en comercios, el boca en boca— que no ofrecen búsqueda, vigencia, verificación de ubicación ni estado. Posta es una cartelera hiperlocal verificada que centraliza esa información: cada publicación tiene categoría de un catálogo único, ubicación validada contra zonas publicadas y un ciclo de vida con resolución.'
		},
		{
			tipo: 'parrafo',
			texto: 'Se implementó una API REST en Rust con autenticación por sesiones opacas, y un cliente web multiplataforma con cartelera filtrable, publicación con mapa, categorías y verificación geográfica, sobre un modelo de datos PostgreSQL de 15 tablas con borrado lógico y rotación de sesiones.'
		},
		{
			tipo: 'lista',
			items: [
				`Alcance real: ${METRICAS.endpoints} endpoints, catálogo de categorías, zonas verificadas y sesiones con roles.`,
				`Medición al ${METRICAS.fechaMedicion}: ${METRICAS.testsFrontend} tests de frontend, ${METRICAS.testsBackend} de backend, pipeline de verificación en verde.`,
				'Tecnologías: Rust (Axum, SQLx, Tokio), PostgreSQL, Svelte 5, TypeScript, Tailwind CSS, Leaflet con datos de OpenStreetMap.',
				'Limitaciones: sin agente de IA, sin mensajería entre usuarios, sin ABM administrativo; piloto en una sola ciudad.'
			]
		}
	]
};
