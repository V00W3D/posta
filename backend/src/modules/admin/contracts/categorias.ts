// TYPE: Contract
// ROLE: Contrato de admin para categorías (alta).
// RESPONSIBILITY: Definir el esquema de nueva categoría con mensajes rioplatenses.
// DEFINED: NuevaCategoriaInput.

import * as v from 'valibot';

export const NuevaCategoriaInput = v.object({
	slug: v.pipe(v.string(), v.minLength(1, 'el slug es obligatorio')),
	label_es: v.pipe(v.string(), v.minLength(1, 'el nombre es obligatorio')),
	label_en: v.optional(v.string()),
	accent_hex: v.optional(v.string()),
	icon: v.optional(v.string())
});
