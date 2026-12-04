// TYPE: Functional
// ROLE: Numeración y referencias cruzadas de tablas y figuras por orden.
// RESPONSIBILITY: Derivar el número de cada tabla/figura por orden de
//                  documento y resolver {{tabla:id}} / {{figura:id}}.
// MAIN OPERATION: Resolver referencias y validar destinos existentes.

import { SECCIONES } from './index';
import type { Bloque, Seccion, Subseccion } from './tipos';

// Propósito: una sola fuente para "Tabla N"/"Figura N"; falla si un ref
// apunta a un id inexistente, para no publicar citas rotas.
// Memoiza el mapa (SECCIONES es estático: se calcula una sola vez).
const enOrden = (secciones: Seccion[]): Bloque[] => {
	const out: Bloque[] = [];
	const juntar = (bloques: Bloque[], subs?: Subseccion[]) => {
		out.push(...bloques);
		for (const sub of subs ?? []) juntar(sub.bloques);
	};
	for (const s of secciones) juntar(s.bloques, s.subsecciones);
	return out;
}

/** Mapa de numeración de un documento (técnico o manual). */
export type MapaNumeracion = { tablas: Map<string, number>; figuras: Map<string, string> };

const memoPorDocumento = new WeakMap<Seccion[], MapaNumeracion>();

/** Bloques del documento en orden (figuras y tablas). */
export const bloquesEnOrden = (secciones: Seccion[] = SECCIONES): Bloque[] => enOrden(secciones);

/** Símbolo exportado `mapaNumeracion`. */
export const mapaDe = (secciones: Seccion[]): MapaNumeracion => {
	const previo = memoPorDocumento.get(secciones);
	if (previo) return previo;
	const tablas = new Map<string, number>();
	const figuras = new Map<string, string>();
	let enAnexo = false;
	let figurasAnexo = 0;
	for (const b of enOrden(secciones)) {
		if (b.tipo === 'apendice') enAnexo = true;
		if (b.tipo === 'tabla' && !tablas.has(b.id)) tablas.set(b.id, tablas.size + 1);
		if ((b.tipo === 'figura' || b.tipo === 'hu' || b.tipo === 'captura' || b.tipo === 'formula') && !figuras.has(b.id))
			figuras.set(b.id, enAnexo ? `A${++figurasAnexo}` : `${figuras.size + 1}`);
	}
	const mapa = { tablas, figuras };
	memoPorDocumento.set(secciones, mapa);
	return mapa;
};

/** Mapa del documento técnico (el de siempre). */
export const mapaNumeracion = (): MapaNumeracion => mapaDe(SECCIONES);

/** Símbolo exportado `labelTabla`. */
export const labelTabla = (id: string): string => {
	const { tablas } = mapaNumeracion();
	const n = tablas.get(id);
	if (n === undefined) throw new Error(`Referencia a tabla inexistente: ${id}`);
	return `Tabla ${n}`;
}

/** Símbolo exportado `labelFigura`. */
export const labelFigura = (id: string): string => {
	const { figuras } = mapaNumeracion();
	const n = figuras.get(id);
	if (n === undefined) throw new Error(`Referencia a figura inexistente: ${id}`);
	return `Figura ${n}`;
}


/** Resuelve {{tabla:id}} y {{figura:id}} dentro de un texto; lanza si falta el destino. */
export const resolverTexto = (texto: string): string => {
	return texto
		.replace(/\{\{tabla:([\w-]+)\}\}/g, (_, id: string) => labelTabla(id))
		.replace(/\{\{figura:([\w-]+)\}\}/g, (_, id: string) => labelFigura(id));
}
