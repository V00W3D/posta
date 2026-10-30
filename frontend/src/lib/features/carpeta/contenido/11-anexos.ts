// Anexos — Apéndice A: tecnologías utilizadas, en tabla APA.

import type { Seccion } from './tipos';
import { TECNOLOGIAS } from './tecnologias';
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

const tecnologias = CLAVES
	.map((k) => TECNOLOGIAS.find((t) => t.id === k))
	.filter((t): t is Tecnologia => t !== undefined);

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '10',
	title: 'Anexos',
	bloques: [
		{ tipo: 'apendice', label: 'Apéndice A', titulo: 'Tecnologías utilizadas' },
		{
			tipo: 'tabla',
			id: 'fichas-tecnicas',
			cabeza: ['Tecnología', 'Versión', 'Autor', 'Licencia', 'Función'],
			leyenda: 'Tecnologías en uso.',
			rows: tecnologias.map((t) => [t.nombre, t.version, t.autor, t.licencia, t.rol]),
			fuente: 'Elaboración propia.'
		},
		{ tipo: 'apendice', label: 'Apéndice B', titulo: 'Manual de usuario' },
		{
			tipo: 'parrafo',
			texto:
				'El recorrido paso a paso de la aplicación se entrega en el documento Manual de usuario de Posta, con capturas de cada pantalla y la referencia al caso de uso que ejecuta cada paso.'
		}
	]
};
