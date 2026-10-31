// Anexo — fichas técnicas de las tecnologías utilizadas.

import type { Seccion } from './tipos';
import { TECNOLOGIAS } from './tecnologias';

/** Símbolo exportado `SECCION_ANEXO`. */
export const SECCION_ANEXO: Seccion = {
	id: 'anexo',
	numero: '10',
	title: 'Tecnologías utilizadas',
	bloques: [
		{
			tipo: 'ficha-tec',
			id: 'tecnologias',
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
};
