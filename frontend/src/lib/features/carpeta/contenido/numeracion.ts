// TYPE: Functional
// ROLE: Numeración y referencias cruzadas de tablas y figuras por orden.
// RESPONSIBILITY: Derivar el número de cada tabla/figura por orden de
//                  documento y resolver {{tabla:id}} / {{figura:id}}.
// MAIN OPERATION: Resolver referencias y validar destinos existentes.

import { SECCIONES } from './index';
import type { Bloque, Subseccion } from './tipos';

// Propósito: una sola fuente para "Tabla N"/"Figura N"; falla si un ref
// apunta a un id inexistente, para no publicar citas rotas.
// Memoiza el mapa (SECCIONES es estático: se calcula una sola vez).
const enOrden = (): Bloque[] => {
	const out: Bloque[] = [];
	const juntar = (bloques: Bloque[], subs?: Subseccion[]) => {
		out.push(...bloques);
		for (const sub of subs ?? []) juntar(sub.bloques);
	};
	for (const s of SECCIONES) juntar(s.bloques, s.subsecciones);
	return out;
}

let memo: { tablas: Map<string, number>; figuras: Map<string, number> } | null = null;

/** Símbolo exportado `mapaNumeracion`. */
export const mapaNumeracion = (): { tablas: Map<string, number>; figuras: Map<string, number> } => {
	if (memo) return memo;
	const tablas = new Map<string, number>();
	const figuras = new Map<string, number>();
	for (const b of enOrden()) {
		if ((b.tipo === 'tabla' || b.tipo === 'ficha-tec') && !tablas.has(b.id)) tablas.set(b.id, tablas.size + 1);
		if ((b.tipo === 'figura' || b.tipo === 'captura') && !figuras.has(b.id))
			figuras.set(b.id, figuras.size + 1);
	}
	memo = { tablas, figuras };
	return memo;
}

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

/** Símbolo exportado `captionOf`. */
export const captionOf = (id: string): string => {
	for (const b of enOrden()) {
		if ((b.tipo === 'tabla' || b.tipo === 'ficha-tec' || b.tipo === 'figura' || b.tipo === 'captura') && b.id === id)
			return b.leyenda;
	}
	throw new Error(`Leyenda inexistente: ${id}`);
}

/** Resuelve {{tabla:id}} y {{figura:id}} dentro de un texto; lanza si falta el destino. */
export const resolverTexto = (texto: string): string => {
	return texto
		.replace(/\{\{tabla:([\w-]+)\}\}/g, (_, id: string) => labelTabla(id))
		.replace(/\{\{figura:([\w-]+)\}\}/g, (_, id: string) => labelFigura(id));
}
