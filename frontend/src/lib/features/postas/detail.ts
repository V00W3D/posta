// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).

/** Destino de login para una acción sin sesión desde el detalle inline. */
export const loginRedirect = (id: string): string => {
	return loginUrl(`/inicio?post=${id}`);
}

/**
 * URL de login con retorno al destino dado (un solo punto de encoding).
 * @param target Ruta interna a la que volver tras entrar.
 * @returns Ruta /ingresar con redirect seguro.
 */
/** Símbolo exportado `loginUrl`. */
export const loginUrl = (target: string): string => {
	const safe = target.startsWith('/') && !target.startsWith('//') ? target : '/inicio';
	return `/ingresar?redirect=${encodeURIComponent(safe)}`;
}

/** Arma el payload de adhesión: verbo válido de la categoría; monto solo con `ofrecer`. */
export const buildResponsePayload = (
	type: string,
	category: string,
	monto: string | undefined,
	esVerbo: (category: string, tipo: string) => boolean
): { tipo: string; monto?: string } | { error: string } => {
	if (!esVerbo(category, type)) return { error: `«${type}» no vale para esta posta` };
	const m = (monto ?? '').trim();
	if (type !== 'ofrecer' && m) return { error: 'El monto solo vale con ofrecer' };
	if (type === 'ofrecer' && !m) return { tipo: type };
	return m ? { tipo: type, monto: m } : { tipo: type };
}
