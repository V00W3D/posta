// TYPE: Contract
// ROLE: Contratos de los catálogos públicos (categorías y plantillas).
// RESPONSIBILITY: Declarar ruta, acceso, I/O, códigos, mensajes y ejemplos
// de cada endpoint de catálogo para que `endpoint()` lo ejecute.
// DEFINED: ContratoListarCategorias.

import * as v from 'valibot';
import type { Contrato } from '../contratos.ts';

/** Categoría del catálogo (lo que devuelve el GET). */
export const CategoriaSalida = v.object({
	slug: v.string(),
	label_es: v.string(),
	accent_hex: v.string(),
	icon: v.string(),
	active: v.boolean()
});

export const ContratoListarCategorias = {
	path: '/categorias',
	method: 'GET',
	access: 'public',
	cache: 'public, max-age=300',
	I: {},
	O: v.array(CategoriaSalida),
	codes: [200],
	messages: ['OK'],
	examples: [
		{
			titulo: 'catálogo con las 7 categorías',
			responde: [{ slug: 'lugares', label_es: 'Lugares', accent_hex: '#2f6fed', icon: 'map-pin', active: true }],
			codigo: 200
		}
	]
} satisfies Contrato;
