// TYPE: Functional
// ROLE: Lógica pura del detalle de posta (UI-08)
// RESPONSIBILITY: Redirección post-login del detalle
// MAIN OPERATION: redireccionLogin

/** Destino de login para una acción sin sesión desde el detalle inline. */
export const loginRedirect = (id: string): string => {
	return `/login?redirect=${encodeURIComponent(`/feed?post=${id}`)}`;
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
