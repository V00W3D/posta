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
		if (b.tipo === 'tabla' && !tablas.has(b.id)) tablas.set(b.id, tablas.size + 1);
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

/** Resuelve {{tabla:id}} y {{figura:id}} dentro de un texto; lanza si falta el destino. */
export const resolverTexto = (texto: string): string => {
	return texto
		.replace(/\{\{tabla:([\w-]+)\}\}/g, (_, id: string) => labelTabla(id))
		.replace(/\{\{figura:([\w-]+)\}\}/g, (_, id: string) => labelFigura(id));
}

/** Todos los destinos {{...}} y bloques ref declarados en el documento. */
export const destinosReferenciados = (): string[] => {
	const out: string[] = [];
	const re = /\{\{(tabla|figura):([\w-]+)\}\}/g;
	const juntar = (t: string) => {
		for (const m of t.matchAll(re)) out.push(m[2]);
	};
	for (const b of enOrden()) {
		if (b.tipo === 'parrafo' || b.tipo === 'nota' || b.tipo === 'cita') juntar(b.texto);
		if (b.tipo === 'lista') b.items.forEach(juntar);
		if (b.tipo === 'ref') out.push(b.destino);
	}
	return out;
}
