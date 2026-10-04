// TYPE: Functional
// ROLE: Búsqueda del mapa en el cliente (tipos del resultado).
// RESPONSIBILITY: Tipar el resultado de GET /mapa/buscar.

/** Un resultado agrupado por caja (una fila por ocupante). */
export type ResultadoCaja = {
	plot: { x: number; y: number } | null;
	ocupante: string;
	n_coincidencias: number;
	top_posts: Array<{ id: string; titulo: string }>;
}

/** Respuesta de GET /mapa/buscar. */
export type BusquedaMapa = {
	resultados: ResultadoCaja[];
	n_posts: number;
	n_cajas: number;
}
