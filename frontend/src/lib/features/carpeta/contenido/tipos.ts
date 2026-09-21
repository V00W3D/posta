// TYPE: Contract
// ROLE: Tipos del documento carpeta — vocabulario de bloques y secciones.
// RESPONSIBILITY: Definir cada forma de contenido una sola vez. Las tablas y
//                  figuras se identifican por id; el número se deriva por orden
//                  (ver numeracion.ts) y la leyenda guarda solo el texto.
// DEFINED: Bloque, Celda, Figura, Seccion, Subseccion.

/** Ícono de marca: SVG oficial (Simple Icons, CC0) o distintivo tipográfico. */
export type IconoMarca =
	| { tipo: 'svg'; path: string; hex: string }
	| { tipo: 'texto'; texto: string };

/** Celda de tabla: texto o texto con ícono identificatorio. */
export type Celda = string | { texto: string; icono?: IconoMarca };

export type Bloque =
	| { tipo: 'parrafo'; texto: string }
	| { tipo: 'lista'; items: string[] }
	| { tipo: 'subtitulo'; texto: string }
	| { tipo: 'tabla'; id: string; cabeza: string[]; filas: Celda[][]; leyenda: string }
	| { tipo: 'figura'; id: string; svg: string; leyenda: string; fuente?: string }
	| { tipo: 'captura'; id: string; src: string; leyenda: string; fuente?: string }
	| { tipo: 'ref'; destino: string }
	| { tipo: 'codigo'; lenguaje: string; texto: string }
	| { tipo: 'nota'; texto: string }
	| { tipo: 'cita'; texto: string; fuente: string }
	| { tipo: 'salto' };

export interface Subseccion {
	id: string;
	numero: string;
	titulo: string;
	bloques: Bloque[];
}

export interface Seccion {
	id: string;
	numero: string;
	titulo: string;
	bloques: Bloque[];
	subsecciones?: Subseccion[];
}

export interface Portada {
	proyecto: string;
	autor: string;
	carrera: string;
	institucion: string;
	tutor: string;
	fecha: string;
}
