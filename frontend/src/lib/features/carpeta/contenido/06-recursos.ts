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
				'El proyecto se desarrolló de forma individual con una notebook personal y software libre. No requirió infraestructura contratada ni servicios pagos; la aplicación se ejecuta localmente y la carpeta se entrega como PDF.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Recursos humanos'
		},
		{
			tipo: 'parrafo',
			texto:
				'Una persona asume los roles de Product Owner, Scrum Master y equipo de desarrollo; no hubo equipo adicional.'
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
		}
	]
};
