// TYPE: Functional
// ROLE: Índice de la carpeta — ensambla las secciones en el orden de la guía.
// RESPONSIBILITY: Un solo lugar con el orden (portada e índice no numerados,
//                  1–10 según la guía UTN-FRT). El render no ordena nada.
// DEFINES: SECCIONES.

import type { Seccion } from './tipos';
import { SECCION_RESUMEN } from './01-resumen';
import { SECCION_INTRODUCCION } from './02-introduccion';
import { SECCION_ESTADO } from './03-estado';
import { SECCION_DESCRIPCION } from './04-descripcion';
import { SECCION_METODOLOGIA } from './05-metodologia';
import { SECCION_RECURSOS } from './06-recursos';
import { SECCION_PLAN } from './07-plan';
import { SECCION_RESULTADOS } from './09-resultados';
import { SECCION_REFERENCIAS } from './08-referencias';
import { SECCION_MANUAL } from './10-manual';
import { SECCION_REGISTRO } from './09-resultados';
import { SECCION_ANEXOS } from './11-anexos';

/** Símbolo exportado `SECCIONES`. */
export const SECCIONES: Seccion[] = [
	SECCION_RESUMEN,
	SECCION_INTRODUCCION,
	SECCION_ESTADO,
	SECCION_DESCRIPCION,
	SECCION_METODOLOGIA,
	SECCION_RECURSOS,
	SECCION_PLAN,
	SECCION_RESULTADOS,
	SECCION_REFERENCIAS,
	SECCION_ANEXOS
];

/** Secciones del manual de usuario (documento separado de la carpeta técnica). */
export const MANUAL_SECCIONES: Seccion[] = [
	{ ...SECCION_MANUAL, numero: '1', title: 'Cómo usar Posta' },
	{ ...SECCION_REGISTRO, numero: '2' }
];
