// Recursos necesarios — personas, equipos, software y servicios del TFI.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RECURSOS`. */
export const SECCION_RECURSOS: Seccion = {
	id: 'recursos',
	numero: '6',
	title: 'Recursos Necesarios',
	bloques: [
		{
			tipo: 'subtitulo',
			texto: 'Recursos humanos'
		},
		{
			tipo: 'tabla',
			id: 'roles-scrum',
			cabeza: ['Rol de Scrum', 'Responsabilidad', 'Asignación'],
			leyenda: 'Roles de Scrum asumidos en el proyecto.',
			rows: [
				['Product Owner', 'Define el Product Backlog, prioriza por valor y valida el incremento.', 'Autor'],
				['Scrum Master', 'Facilita las ceremonias, elimina impedimentos y cuida el marco de Scrum.', 'Autor'],
				['Equipo de desarrollo', 'Diseña, implementa, verifica y entrega las historias.', 'Autor']
			]
		},
		{
			tipo: 'subtitulo',
			texto: 'Recursos materiales'
		},
		{
			tipo: 'tabla',
			id: 'recursos-materiales',
			cabeza: ['Recurso', 'Detalle', 'Uso en el proyecto'],
			leyenda: 'Equipos, software y servicios utilizados.',
			rows: [
				['Equipo de desarrollo', 'PC principal con Linux', 'Desarrollo, ejecución local y generación de la carpeta.'],
				['Equipo de demostración', 'Notebook con Linux', 'Presentación y recorrido del proyecto.'],
				['Software de desarrollo', 'Bun, SvelteKit, TypeScript, PostgreSQL y Git', 'Construcción de la aplicación y control de versiones.'],
				['Herramientas de calidad', 'TypeScript, svelte-check, oxlint y scripts de verificación', 'Controles estáticos y verificación del PDF.'],
				['Servicio de clasificación', 'Modelo local de lenguaje (Laya)', 'Clasificación de contenido sin servicios externos pagos.'],
				['Documentación', 'Navegador Chromium y utilidades PDF', 'Impresión A4, figuras y control de páginas.']
			],
		}
	]
};
