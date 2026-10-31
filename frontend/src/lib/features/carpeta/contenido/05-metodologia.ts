// Metodología — Scrum, arquitectura y una sola figura de historias.

import type { Seccion } from './tipos';
import { FIGURAS_HU } from './historias';

/** Símbolo exportado `SECCION_METODOLOGIA`. */
export const SECCION_METODOLOGIA: Seccion = {
	id: 'metodologia',
	numero: '5',
	title: 'Metodología',
	bloques: [],
	subsecciones: [
		{
			id: 'enfoque',
			numero: '5.1',
			title: 'Enfoque metodológico',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Se utilizó la metodología ágil Scrum. El proyecto se organizó en un único sprint de desarrollo, con Sprint Planning, daily meetings, Sprint Review y Retrospective.'
				}
			]
		},
		{
			id: 'diseno-met',
			numero: '5.2',
			title: 'Diseño del sistema y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La solución tiene tres piezas: cliente web, servicio HTTP y base de datos relacional. El servicio se organiza en módulos con una sola dirección de dependencias.'
				}
			]
		},
		{
			id: 'historias',
			numero: '5.3',
			title: 'Historias de usuario',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Veintitrés historias agrupadas por módulo, con prioridad, estado, horas y criterios de aceptación.'
				},
				...FIGURAS_HU()
			]
		},
		{
			id: 'tecnologias-met',
			numero: '5.4',
			title: 'Tecnologías utilizadas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'SvelteKit y Svelte 5 en el cliente; Hono sobre Bun en el servicio; PostgreSQL con Drizzle para los datos; Valibot para validación y Figtree como tipografía.'
				}
			]
		}
	]
};
