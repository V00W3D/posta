// TYPE: Contract
// ROLE: Tipos del documento carpeta — vocabulario de bloques y secciones.
// RESPONSIBILITY: Definir cada forma de contenido una sola vez. Las tablas y
//                  figuras se identifican por id; el número se deriva por orden
//                  (ver numeracion.ts) y la leyenda guarda solo el texto.
// DEFINED: Bloque, Celda, Figura, Seccion, Subseccion.

/** Ícono de marca: SVG oficial (Simple Icons, CC0), logo oficial vendored o distintivo tipográfico. */
export type IconBrand =
	| { tipo: 'svg'; path: string; hex: string }
	| { tipo: 'raw'; svg: string }
	| { tipo: 'texto'; texto: string }
	| { tipo: 'img'; src: string; alt: string };

/** Celda de tabla: texto o texto con ícono identificatorio. */
export type Celda = string | { texto: string; icono?: IconBrand };

/** Tarjeta del backlog: 1 HU = 1 tarjeta = N CU, con historia, prioridad y costo. */
export type Tarjeta = {
	id: string;
	titulo: string;
	historia: string;
	prioridad: 'Alta' | 'Media';
	linea: string;
	estado: string;
	casos?: string[];
};

/** Grupo de tarjetas bajo una columna del tablero (Terminado, En curso). */
export type GrupoTarjetas = {
	titulo: string;
	tarjetas: Tarjeta[];
};

/** Grupo de líneas de registro bajo un subtítulo. */
export type GrupoRegistro = {
	titulo: string;
	lineas: string[];
};

/** Historia de usuario con su estado y sus criterios. */
export type Historia = {
	id: string;
	titulo: string;
	modulo: string;
	prioridad: 'Alta' | 'Media' | 'Baja';
	estado: 'Backlog' | 'Por hacer' | 'En curso' | 'Terminada';
	horas: string;
	pp: number;
	fp: number;
	actor: string;
	objetivo: string;
	criterios: string[];
	interfaz: string[];
	servicio: string[];
	datos: string[];
	reglas: string[];
};

/** Ficha de tecnología: logo enmarcado + filas uniformes (creador, sitio, licencia, versión, rol). */
export type FichaTec = {
	nombre: string;
	version: string;
	autor: string;
	url: string;
	licencia: string;
	reference: string;
	rol: string;
	icono: IconBrand;
};

/** Ficha de una fuente no técnica: nombre, referencia APA e ícono. */
export type FichaRef = {
	nombre: string;
	reference: string;
	icono: IconBrand;
};

/** Bloque de contenido del documento: una sola forma por bloque. */
export type Bloque =
	| { tipo: 'parrafo'; texto: string }
	| { tipo: 'lista'; items: string[] }
	| { tipo: 'subtitulo'; texto: string }
	| { tipo: 'tabla'; id: string; cabeza: string[]; rows: Celda[][]; leyenda: string; nota?: string; fuente?: string; orientation?: 'portrait' | 'landscape'; columns?: 1 | 2 }
	| { tipo: 'tarjetas'; id: string; leyenda: string; grupos: GrupoTarjetas[] }
	| { tipo: 'registro'; id: string; leyenda: string; grupos: GrupoRegistro[] }
	| {
			tipo: 'figura';
			id: string;
			svg: string;
			leyenda: string;
			fuente?: string;
			orientation?: 'portrait' | 'landscape';
	  }
	| { tipo: 'ficha-tec'; id: string; leyenda: string; fichas: FichaTec[] }
	| { tipo: 'ficha-ref'; id: string; fichas: FichaRef[] }
	| { tipo: 'hu'; id: string; leyenda: string; historias: Historia[]; fuente?: string }
	| { tipo: 'formula'; id: string; leyenda: string; html: string }
	| { tipo: 'captura'; id: string; src: string; leyenda: string; fuente?: string }
	| { tipo: 'ref'; destino: string }
	| { tipo: 'codigo'; lenguaje: string; texto: string }
	| { tipo: 'nota'; texto: string }
	| { tipo: 'referencias'; items: string[] }
	| { tipo: 'keywords'; items: string[] }
	| { tipo: 'definiciones'; items: { label: string; text: string }[] }
	| { tipo: 'apendice'; label: string; titulo: string }
	| { tipo: 'cita'; texto: string; fuente: string }
	| { tipo: 'salto' };

/** Símbolo exportado `Subseccion`. */
export type Subseccion = {
	id: string;
	numero: string;
	title: string;
	bloques: Bloque[];
}

/** Símbolo exportado `Seccion`. */
export type Seccion = {
	id: string;
	numero: string;
	title: string;
	bloques: Bloque[];
	subsecciones?: Subseccion[];
}

/** Símbolo exportado `Portada`. */
export type Portada = {
	/** Rótulo de la portada: Manual técnico o Manual de usuario. */
	tipo: string;
	/** Bajada del título. */
	subtitulo: string;
	proyecto: string;
	autor: string;
	/** Legajo del estudiante (portada del documento). */
	legajo?: string;
	carrera: string;
	institucion: string;
	tutor: string;
	fecha: string;
}
