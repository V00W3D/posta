// Metodología — Scrum, arquitectura y una sola figura de historias.

import type { Seccion } from './tipos';
import { FIGURAS_HU, HISTORIAS } from './historias';
import { TECNOLOGIAS } from './tecnologias';

/** Símbolo exportado `SECCION_METODOLOGIA`. */
export const SECCION_METODOLOGIA: Seccion = {
	id: 'metodologia',
	numero: '7',
	title: 'Metodología',
	bloques: [],
	subsecciones: [
		{
			id: 'enfoque',
			numero: '7.1',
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
			numero: '7.2',
			title: 'Diseño del sistema y arquitectura',
			bloques: [
				{
					tipo: 'tabla',
					id: 'arquitectura',
					cabeza: ['Pieza', 'Implementación'],
					leyenda: 'Arquitectura del sistema.',
					rows: [
						['Monorepo', 'Dos workspaces, backend y frontend, con contratos y scripts compartidos en la raíz.'],
						['Backend', 'API HTTP modular por dominio: auth, posts, social, world, admin, media, events y legales. Cada módulo separa contratos Valibot, servicios y endpoints.'],
						['Frontend', 'SvelteKit y Svelte 5 con runes; capas núcleo (HTTP y async), dominio (tipos y reglas), features (UI y API delgada) y diseño (primitivas).'],
						['Persistencia', 'Drizzle sobre PostgreSQL; pool y ORM únicos creados de forma perezosa como singleton de módulo, sin clases.'],
						['Estilo', 'Funciones, closures y objetos literales; el código de la aplicación no usa POO.'],
						['Comunicación', 'HTTP/JSON y WebSocket para avisos en vivo, con una sola dirección de dependencia entre capas.']
					]
				}
			]
		},
		{
			id: 'historias',
			numero: '7.3',
			title: 'Historias de usuario',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						`${HISTORIAS.length} historias agrupadas por módulo, con prioridad, estado, horas y criterios de aceptación.`
				},
				...FIGURAS_HU()
			]
		},
		{
			id: 'tecnologias-metodologia',
			numero: '7.4',
			title: 'Tecnologías utilizadas',
			bloques: [
				{
					tipo: 'ficha-tec',
					id: 'tecnologias-metodologia',
					leyenda: 'Tecnologías del proyecto y su rol.',
					fichas: TECNOLOGIAS.filter((t) => ['sveltekit','svelte','typescript','vite','tailwindcss','hono','drizzle','postgresql','valibot','argon2','bun','figtree'].includes(t.id)).map((t) => ({
						nombre: t.nombre,
						icono: t.icono,
						autor: t.autor,
						url: t.url,
						licencia: t.licencia,
						reference: t.reference,
						version: t.version,
						rol: t.rol
					}))
				}
			]
		}
	]
};
