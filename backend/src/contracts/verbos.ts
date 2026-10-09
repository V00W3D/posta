// TYPE: Contract
// ROLE: Vocabulario único de adhesiones (verbos por canal, sin likes).
// RESPONSIBILITY: Declarar la tabla canal→verbos y sus predicados.
// DEFINED: ADHESION_TYPES, VERBS_BY_CANAL, VERB_LABELS, isCanalVerb, verbsOf, isAdhesionAmount.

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

/** Tabla única canal → verbos. Backend y frontend la usan; nadie la duplica. */
export const VERBS_BY_CANAL: Record<string, readonly ResponseType[]> = {
	global: ['me_sumo', 'puedo_ayudar', 'difundir', 'preguntar', 'voy', 'recomendar'],
	mercado: ['interesa', 'ofrecer', 'preguntar', 'pedir_turno', 'recomendar'],
	eventos: ['voy', 'me_sumo', 'difundir', 'preguntar'],
	ayuda: ['puedo_ayudar', 'difundir', 'ofrecer', 'lo_vi', 'lo_tengo'],
	alertas: ['confirmo', 'ya_paso', 'difundir'],
	sistema: ['difundir']
};

/** Verbos de un canal (vacío si el canal es desconocido). */
export const verbsOf = (category: string): readonly ResponseType[] => {
	return VERBS_BY_CANAL[category] ?? [];
}

/** true si el verbo vale para ese canal. */
export const isCanalVerb = (category: string, type: unknown): type is ResponseType => {
	return typeof type === 'string' && (verbsOf(category) as readonly string[]).includes(type);
}

/** true si el valor es un verbo conocido (de cualquier canal). */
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

