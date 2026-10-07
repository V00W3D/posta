// TYPE: Contract
// ROLE: Tabla de verbos duplicada para UX (fuente única: backend/src/contracts).
// RESPONSIBILITY: Duplicar la tabla solo-lectura categoría/propiedad→verbos (paridad con backend).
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
	'preguntar',
	'a_favor',
	'en_contra'
] as const;

/** Verbo de adhesión a una posta (sin like genérico). */
export type ResponseType = (typeof RESPONSE_TYPES)[number];

/** Etiqueta en español de cada verbo (botón de adhesión). */
export const VERB_LABELS: Record<ResponseType, string> = {
	'me_sumo': 'Me sumo',
	'voy': 'Voy',
	'confirmo': 'Confirmar',
	'ya_paso': 'Ya pasó',
	'puedo_ayudar': 'Puedo ayudar',
	'difundir': 'Difundir',
	'lo_vi': 'Lo vi',
	'lo_tengo': 'Lo tengo',
	'pedir_turno': 'Pedir turno',
	'recomendar': 'Recomendar',
	'ofrecer': 'Ofrecer',
	'interesa': 'Me interesa',
	'preguntar': 'Preguntar',
	'a_favor': 'A favor',
	'en_contra': 'En contra'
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

