// TYPE: Contract
// ROLE: Esquemas valibot del dominio compartidos por backend-ts (y quien los pida).
// RESPONSIBILITY: Declarar los esquemas de alta, edición, mensaje y encuentro.
// DEFINED: CrearPostaInput, EditarPostaInput, CrearMensajeInput, EncuentroInput.

// Fuente única de los esquemas hoy copiados en
// backend-ts/src/modules/postas/contracts/{crear,editar,mensajes}.ts con los
// mismos rangos que POSTA_LIMITS/MENSAJE_LIMITS. Mensajes rioplatenses
// intactos; el backend-ts los re-exporta para no romper imports.

import * as v from 'valibot';
import { POSTA_LIMITS, MENSAJE_LIMITS } from './limites.ts';

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));
const rango = (min: number, max: number, msg: string) =>
	v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

const PostaItemInputSchema = v.object({
	kind: v.string(),
	label: v.optional(v.string()),
	data: v.optional(v.unknown(), {})
});

export const CrearPostaInput = v.object({
	categoria: v.pipe(v.string(), v.minLength(1, 'la categoría es obligatoria')),
	titulo: str(
		POSTA_LIMITS.titulo.min,
		POSTA_LIMITS.titulo.max,
		'el título mide 3 a 120 caracteres'
	),
	cuerpo: v.optional(
		v.pipe(v.string(), v.maxLength(POSTA_LIMITS.cuerpo.max, 'el cuerpo mide 2000 como máximo'))
	),
	tag: v.optional(v.string()),
	foto: v.optional(v.pipe(v.string(), v.url('la foto tiene que ser una URL válida'))),
	zone: v.optional(v.string()),
	lat: v.optional(rango(POSTA_LIMITS.lat.min, POSTA_LIMITS.lat.max, 'lat fuera de rango')),
	lng: v.optional(rango(POSTA_LIMITS.lng.min, POSTA_LIMITS.lng.max, 'lng fuera de rango')),
	regla_resolucion: v.optional(v.string()),
	items: v.optional(v.array(PostaItemInputSchema)),
	estilo: v.optional(v.unknown())
});

export const EditarPostaInput = v.object({
	categoria: v.optional(v.pipe(v.string(), v.minLength(1, 'la categoría es obligatoria'))),
	titulo: v.optional(
		str(POSTA_LIMITS.titulo.min, POSTA_LIMITS.titulo.max, 'el título mide 3 a 120 caracteres')
	),
	cuerpo: v.optional(
		v.pipe(v.string(), v.maxLength(POSTA_LIMITS.cuerpo.max, 'el cuerpo mide 2000 como máximo'))
	),
	tag: v.optional(v.string()),
	foto: v.optional(v.pipe(v.string(), v.url('la foto tiene que ser una URL válida'))),
	zone: v.optional(v.string()),
	lat: v.optional(rango(POSTA_LIMITS.lat.min, POSTA_LIMITS.lat.max, 'lat fuera de rango')),
	lng: v.optional(rango(POSTA_LIMITS.lng.min, POSTA_LIMITS.lng.max, 'lng fuera de rango')),
	estilo: v.optional(v.unknown())
});

export const CrearMensajeInput = v.object({
	cuerpo: str(
		MENSAJE_LIMITS.cuerpo.min,
		MENSAJE_LIMITS.cuerpo.max,
		'el cuerpo mide 1 a 1000 caracteres'
	)
});

export const EncuentroInput = v.object({
	lugar: str(
		MENSAJE_LIMITS.encuentro.min,
		MENSAJE_LIMITS.encuentro.max,
		'lugar y cuándo miden 1 a 200 caracteres'
	),
	cuando: str(
		MENSAJE_LIMITS.encuentro.min,
		MENSAJE_LIMITS.encuentro.max,
		'lugar y cuándo miden 1 a 200 caracteres'
	)
});
