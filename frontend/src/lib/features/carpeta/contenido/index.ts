// TYPE: Functional
// ROLE: Índice de la carpeta — ensambla las secciones en el orden de la guía.
// RESPONSIBILITY: Un solo lugar con el orden (portada e índice no numerados,
//                  1–12 según la guía UTN-FRT). El render no ordena nada.
// DEFINES: SECCIONES.

import type { Seccion } from './tipos';
import { SECCION_RESUMEN } from './01-resumen';
import { SECCION_INTRODUCCION } from './02-introduccion';
import { SECCION_ESTADO } from './03-estado';
import { SECCION_DESCRIPCION } from './04-descripcion';
import { SECCION_METODOLOGIA } from './05-metodologia';
import { SECCION_RECURSOS } from './06-recursos';
import { SECCION_PLAN } from './07-plan';
import { SECCION_TABLERO } from './08-tablero';
import { SECCION_RESULTADOS } from './09-resultados';
import { SECCION_MANUAL } from './10-manual';
import { SECCION_REFERENCIAS } from './11-referencias';
import { SECCION_ANEXOS } from './12-anexos';

/** Símbolo exportado `SECCIONES`. */
export const SECCIONES: Seccion[] = [
	SECCION_RESUMEN,
	SECCION_INTRODUCCION,
	SECCION_ESTADO,
	SECCION_DESCRIPCION,
	SECCION_METODOLOGIA,
	SECCION_RECURSOS,
	SECCION_PLAN,
	SECCION_TABLERO,
	SECCION_RESULTADOS,
	SECCION_MANUAL,
	SECCION_REFERENCIAS,
	SECCION_ANEXOS
];
