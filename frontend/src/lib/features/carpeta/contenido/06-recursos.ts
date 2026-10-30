// Recursos necesarios — personas, equipos, software y servicios del TFI.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RECURSOS`. */
export const SECCION_RECURSOS: Seccion = {
	id: 'recursos',
	numero: '6',
	title: 'Recursos Necesarios',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'El proyecto se desarrolló con un equipo individual y los recursos materiales disponibles en el ámbito académico y doméstico. No requirió infraestructura contratada ni servicios pagos.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Recursos humanos'
		},
		{
			tipo: 'tabla',
			id: 'recursos-humanos',
			cabeza: ['Rol', 'Persona', 'Responsabilidad'],
			leyenda: 'Roles del proyecto y responsabilidad principal.',
			rows: [
				['Autor y desarrollador', 'Navarro, Victor Leandro', 'Análisis, diseño, implementación, pruebas y documentación.'],
				['Tutora académica', 'Ing. Ruth Díaz Lamberti', 'Orientación metodológica y revisión de la carpeta.'],
				['Profesor de la cátedra', 'Prof. Raúl Politi', 'Seguimiento académico y criterios de evaluación.']
			],
			fuente: 'Elaboración propia.'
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
				['Equipo de desarrollo', 'Notebook personal con Linux', 'Edición, ejecución local y generación de la carpeta.'],
				['Software de desarrollo', 'Bun, SvelteKit, TypeScript, PostgreSQL y Git', 'Construcción de la aplicación y control de versiones.'],
				['Herramientas de calidad', 'TypeScript, svelte-check, oxlint y scripts de verificación', 'Controles estáticos y verificación del PDF.'],
				['Servicio de clasificación', 'Modelo local de lenguaje (Laya)', 'Clasificación de contenido sin servicios externos pagos.'],
				['Documentación', 'Navegador Chromium y utilidades PDF', 'Impresión A4, figuras y control de páginas.']
			],
			fuente: 'Elaboración propia.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El proyecto no requiere servidores dedicados para la defensa: la aplicación se ejecuta en el equipo del autor y la carpeta se entrega como PDF. El despliegue público queda como trabajo futuro.'
		}
	]
};
