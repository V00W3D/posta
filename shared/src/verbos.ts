// TYPE: Contract
// ROLE: Vocabulario único de adhesiones (verbos por categoría, sin likes).
// RESPONSIBILITY: Declarar la tabla categoría→verbos y sus predicados.
// DEFINED: ADHESION_TYPES, VERBS_BY_CATEGORY, VERB_LABELS, isCategoryVerb, verbsOf, isAdhesionAmount.

/** Los 13 verbos válidos (POST /postas/:id/adherir). Sin like genérico a propósito. */
export const RESPONSE_TYPES = [
	'me_sumo',
	'voy',
	'confirmo',
	'ya_paso',
	'puedo_ayudar',
	'difundir',
	'lo_vi',
	'lo_tengo',
	'pedir_turno',
	'recomendar',
	'ofrecer',
	'interesa',
	'preguntar'
] as const;

/** Verbo de adhesión a una posta (sin like genérico). */
export type ResponseType = (typeof RESPONSE_TYPES)[number];

/** Etiqueta en español de cada verbo (botón de adhesión). */
export const VERB_LABELS: Record<ResponseType, string> = {
	me_sumo: 'Me sumo',
	voy: 'Voy',
	confirmo: 'Confirmar',
	ya_paso: 'Ya pasó',
	puedo_ayudar: 'Puedo ayudar',
	difundir: 'Difundir',
	lo_vi: 'Lo vi',
	lo_tengo: 'Lo tengo',
	pedir_turno: 'Pedir turno',
	recomendar: 'Recomendar',
	ofrecer: 'Ofrecer',
	interesa: 'Me interesa',
	preguntar: 'Preguntar'
};

/** Tabla única categoría → verbos. Backend y frontend la usan; nadie la duplica. */
export const VERBS_BY_CATEGORY: Record<string, readonly ResponseType[]> = {
	venta_oferta: ['interesa', 'ofrecer', 'preguntar'],
	objetos_perdidos: ['lo_vi', 'lo_tengo', 'difundir'],
	alerta_reporte: ['confirmo', 'ya_paso', 'difundir'],
	ayuda_mutua: ['puedo_ayudar', 'difundir', 'ofrecer'],
	propuesta: ['me_sumo', 'puedo_ayudar', 'difundir', 'preguntar'],
	servicio: ['pedir_turno', 'recomendar', 'preguntar', 'ofrecer'],
	lugares: ['voy', 'recomendar', 'preguntar']
};

/** Verbos de una categoría (vacío si la categoría es desconocida). */
export const verbsOf = (category: string): readonly ResponseType[] => {
	return VERBS_BY_CATEGORY[category] ?? [];
}

/** true si el verbo vale para esa categoría. */
export const isCategoryVerb = (category: string, type: unknown): type is ResponseType => {
	return typeof type === 'string' && (verbsOf(category) as readonly string[]).includes(type);
}

/** true si el valor es un verbo conocido (de cualquier categoría). */
export const isResponseType = (t: unknown): t is ResponseType => {
	return typeof t === 'string' && (RESPONSE_TYPES as readonly string[]).includes(t);
}

/** true si el monto es decimal positivo de hasta 2 decimales (solo `ofrecer`). */
export const isResponseAmount = (monto: unknown): boolean => {
	if (monto === undefined || monto === null) return true;
	const s = String(monto).trim();
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return false;
	return Number(s) > 0;
}

/** Las 4 propiedades de un post (PROP-01, rework: reemplazan a las categorías). */
export const PROPIEDADES = ['mercado', 'ayuda', 'aviso', 'dialogo'] as const;

/** Propiedad de un post. */
export type Propiedad = (typeof PROPIEDADES)[number];

/** true si el valor es una propiedad conocida. */
export const isPropiedad = (t: unknown): t is Propiedad => {
	return typeof t === 'string' && (PROPIEDADES as readonly string[]).includes(t);
}

/** Verbos nuevos solo de `dialogo` (posturas, no puntaje). */
export const VERBOS_DIALOGO = ['a_favor', 'en_contra'] as const;

/** Etiqueta en español de los verbos de diálogo. */
export const VERB_LABELS_DIALOGO: Record<string, string> = {
	a_favor: 'A favor',
	en_contra: 'En contra'
};

/** Tabla única propiedad → verbos. Backend y frontend la usan; nadie la duplica. */
export const VERBS_BY_PROPERTY: Record<string, readonly string[]> = {
	'mercado': ['ofrecer', 'pedir_turno', 'preguntar', 'interesa'],
	'ayuda': ['puedo_ayudar', 'lo_tengo', 'lo_vi', 'difundir', 'preguntar'],
	'aviso': ['confirmo', 'ya_paso', 'interesa', 'difundir', 'recomendar', 'preguntar'],
	'dialogo': ['a_favor', 'en_contra', 'preguntar']
};

/** Verbos de una propiedad (vacío si es desconocida). */
export const verbsOfProperty = (propiedad: string): readonly string[] => {
	return VERBS_BY_PROPERTY[propiedad] ?? [];
}

/** Verbos de un conjunto de propiedades (unión sin duplicar, en orden). */
export const verbsOfProperties = (propiedades: readonly string[]): readonly string[] => {
	const out: string[] = [];
	for (const p of propiedades) for (const v of verbsOfProperty(p)) if (!out.includes(v)) out.push(v);
	return out;
}

/** true si el verbo vale para al menos una de las propiedades. */
export const isPropertyVerb = (propiedades: readonly string[], type: unknown): boolean => {
	return typeof type === 'string' && verbsOfProperties(propiedades).includes(type);
}
