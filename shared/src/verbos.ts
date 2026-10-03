// TYPE: Contract
// ROLE: Vocabulario único de adhesiones (verbos por categoría, sin likes).
// RESPONSIBILITY: Declarar la tabla categoría→verbos y sus predicados.
// DEFINED: TIPOS_ADHESION, VERBOS_POR_CATEGORIA, ETIQUETAS_VERBO, esVerboDeCategoria, verbosDe, esMontoAdhesion.

/** Los 13 verbos válidos (POST /postas/:id/adherir). Sin like genérico a propósito. */
export const TIPOS_ADHESION = [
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

export type TipoAdhesion = (typeof TIPOS_ADHESION)[number];

/** Etiqueta en español de cada verbo (botón de adhesión). */
export const ETIQUETAS_VERBO: Record<TipoAdhesion, string> = {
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
export const VERBOS_POR_CATEGORIA: Record<string, readonly TipoAdhesion[]> = {
	venta_oferta: ['interesa', 'ofrecer', 'preguntar'],
	objetos_perdidos: ['lo_vi', 'lo_tengo', 'difundir'],
	alerta_reporte: ['confirmo', 'ya_paso', 'difundir'],
	ayuda_mutua: ['puedo_ayudar', 'difundir', 'ofrecer'],
	propuesta: ['me_sumo', 'puedo_ayudar', 'difundir', 'preguntar'],
	servicio: ['pedir_turno', 'recomendar', 'preguntar', 'ofrecer'],
	lugares: ['voy', 'recomendar', 'preguntar']
};

/** Verbos de una categoría (vacío si la categoría es desconocida). */
export const verbosDe = (categoria: string): readonly TipoAdhesion[] => {
	return VERBOS_POR_CATEGORIA[categoria] ?? [];
}

/** true si el verbo vale para esa categoría. */
export const esVerboDeCategoria = (categoria: string, tipo: unknown): tipo is TipoAdhesion => {
	return typeof tipo === 'string' && (verbosDe(categoria) as readonly string[]).includes(tipo);
}

/** true si el valor es un verbo conocido (de cualquier categoría). */
export const esTipoAdhesion = (t: unknown): t is TipoAdhesion => {
	return typeof t === 'string' && (TIPOS_ADHESION as readonly string[]).includes(t);
}

/** true si el monto es decimal positivo de hasta 2 decimales (solo `ofrecer`). */
export const esMontoAdhesion = (monto: unknown): boolean => {
	if (monto === undefined || monto === null) return true;
	const s = String(monto).trim();
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return false;
	return Number(s) > 0;
}
