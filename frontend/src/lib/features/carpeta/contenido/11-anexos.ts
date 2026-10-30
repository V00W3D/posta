// Anexo — tecnologías utilizadas, con autor, licencia y función.

import type { Seccion } from './tipos';
import { TECNOLOGIAS } from './tecnologias';
import type { FichaTec } from './tipos';
import type { Tecnologia } from './tecnologias';

/** Tecnologías del anexo, en el orden en que se presentan. */
const CLAVES = [
	'sveltekit',
	'svelte',
	'typescript',
	'vite',
	'tailwindcss',
	'hono',
	'drizzle',
	'postgresql',
	'valibot',
	'argon2',
	'bun',
	'figtree'
];

const ficha = (t: Tecnologia): FichaTec => ({
	nombre: t.nombre,
	icono: t.icono,
	autor: t.autor,
	url: t.url,
	licencia: t.licencia,
	reference: t.reference,
	version: t.version,
	rol: t.rol
});

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '10',
	title: 'Anexos',
	bloques: [
				{
					tipo: 'subtitulo',
					texto: 'Anexo A — Tecnologías utilizadas'
				},
				{
					tipo: 'ficha-tec',
					id: 'fichas-tecnicas',
					leyenda: 'Tecnologías en uso.',
					fichas: CLAVES.map((k) => TECNOLOGIAS.find((t) => t.id === k)).filter((t): t is Tecnologia => t !== undefined).map(ficha)
				},
				{
					tipo: 'subtitulo',
					texto: 'Anexo B — Manual de usuario'
				},
				{
					tipo: 'parrafo',
					texto:
						'El recorrido paso a paso de la aplicación se entrega en el documento Manual de usuario de Posta, con capturas de cada pantalla y la referencia al caso de uso que ejecuta cada paso.'
				}
	]
};
