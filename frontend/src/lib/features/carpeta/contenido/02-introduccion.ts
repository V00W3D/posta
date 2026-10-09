// Introducción — contexto, problema, justificación y objetivos medibles.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_INTRODUCCION`. */
export const SECCION_INTRODUCCION: Seccion = {
	id: 'introduccion',
	numero: '2',
	title: 'Introducción',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'En los barrios de San Miguel de Tucumán, como en la mayoría de las ciudades argentinas, la información comunitaria —qué se vende, qué se busca, qué se encontró— circula por medios efímeros y no estructurados. Cuando un vecino necesita algo, su única opción es preguntar en grupos o recorrer comercios; cuando ofrece algo, su alcance depende de a cuántas personas les llegue el mensaje antes de que se pierda.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El trabajo se justifica porque el problema es real, acotado y sin solución adecuada disponible: las plataformas existentes optimizan el comercio a escala o la conversación social, pero ninguna combina publicación estructurada, verificación barrial y resolución con estado. Resolverlo ejercita de forma integrada los saberes de la carrera: modelado de datos, backend, frontend, validación, seguridad básica y documentación.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivo general'
		},
		{
			tipo: 'parrafo',
			texto:
				'Construir una cartelera hiperlocal verificada funcional, con API, cliente y base de datos propios.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Objetivos específicos'
		},
		{
			tipo: 'lista',
			items: [
				'OE-01: Exponer una API REST con registro, login, logout y CRUD de publicaciones con control de autoría (verificado en la sección 8).',
				'OE-02: Zona aproximada declarada por quien publica (país y provincia de lista curada, sin GPS ni IP) con filtro por zona (verificado en la sección 8).',
				'OE-03: Servir un catálogo único de seis canales fijos consumido por el cliente sin duplicar datos.',
				'OE-04: Entregar un cliente web como SPA estática preparada para empaquetado (Tauri previsto, sin src-tauri/ en el repo), con cartelera filtrable, publicación y estados de carga, error y vacío.',
				'OE-05: Sostener verificación automatizada (tests, tipos y lint) en verde sobre cada cambio.'
			]
		}
	]
};
