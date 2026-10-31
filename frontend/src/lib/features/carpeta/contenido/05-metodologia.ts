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
					tipo: 'definiciones',
					items: [
						{
							label: 'Monorepo',
							text: 'dos workspaces, backend y frontend, con los contratos y los scripts en la raíz.'
						},
						{
							label: 'Backend',
							text: 'API HTTP modular por dominio (auth, posts, social, world, admin, media, events y legales); cada módulo separa contratos Valibot, servicios y endpoints.'
						},
						{
							label: 'Frontend',
							text: 'SvelteKit y Svelte 5 con runes; capas core (HTTP y async), domain (tipos y reglas), features (UI y API delgada) y design-system.'
						},
						{
							label: 'Persistencia',
							text: 'Drizzle sobre PostgreSQL; pool y ORM únicos creados de forma perezosa (singleton de módulo), sin clases.'
						},
						{
							label: 'Estilo',
							text: 'funciones, closures y objetos literales; el código de la aplicación no usa POO.'
						},
						{
							label: 'Comunicación',
							text: 'HTTP/JSON y WebSocket para avisos en vivo, con una sola dirección de dependencia entre capas.'
						}
					]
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
		}
	]
};
