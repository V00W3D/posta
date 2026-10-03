// TYPE: Functional
// ROLE: Lógica pura de la conversación del detalle (UI-44)
// RESPONSIBILITY: Texto de resuelta, contador, sugerencias y encuentro fijado
// MAIN OPERATION: encuentroFijadoDe, aplicarSugerencia, mostrarContador

import type { Deteccion, PostaItem, PostaMensaje } from '$lib/domain/posta';

/** Texto exacto de la card cuando la posta está resuelta (CU-UI-44-01). */
export const TEXTO_RESUELTA = 'Esta posta ya está resuelta';

/** Desde cuándo se muestra el contador del campo (card: "contador desde 800/1000"). */
export const UMBRAL_CONTADOR = 800;

/** El contador solo se muestra desde el umbral; antes estorba. */
export const mostrarContador = (len: number, max: number = 1000): boolean => {
	return len >= UMBRAL_CONTADOR && max > 0;
}

/** Aceptar abre el formulario de encuentro; las demás acciones no abren nada. */
export const accionAceptar = (d: Pick<Deteccion, 'accion'>): 'abrir-encuentro' | 'nada' => {
	return d.accion === 'fijar_encuentro' ? 'abrir-encuentro' : 'nada';
}

/** Descartar no cambia nada más que sacar la sugerencia de la lista. */
export const descartarSugerencia = <T extends { accion: string; tipo: string }>(
	todas: T[],
	una: T
): T[] => {
	return todas.filter((x) => x !== una);
}

/** Mensaje optimista: aparece antes de la respuesta del servidor (CA-UI-44-01). */
export const mensajeOptimista = (
	postaId: string,
	autorId: string,
	cuerpo: string
): PostaMensaje => {
	return {
		id: `tmp-${Date.now()}`,
		posta_id: postaId,
		author_id: autorId,
		cuerpo,
		created_at: new Date().toISOString(),
		editado: false,
		pendiente: true
	} as PostaMensaje;
}

/** Encuentro fijado (CD): sale de los items o de la constancia del chat. */
export const encuentroFijadoDe = (
	items: PostaItem[],
	mensajes: Pick<PostaMensaje, 'cuerpo'>[]
): string | null => {
	const lugar = items.find((i) => (i.data as Record<string, unknown>)['key'] === 'lugar_encuentro');
	const cuando = items.find((i) => i.label === 'encuentro');
	const vl = lugar ? String((lugar.data as Record<string, unknown>)['value'] ?? '') : '';
	const vc = cuando
		? String(
				((cuando.data as Record<string, unknown>)['start'] as string | undefined) ??
					(cuando.data as Record<string, unknown>)['value'] ??
					''
			)
		: '';
	if (vl || vc) return [vl, vc].filter(Boolean).join(' — ') || null;
	const constancia = [...mensajes]
		.reverse()
		.find((m) => m.cuerpo.toLowerCase().startsWith('encuentro fijado:'));
	if (!constancia) return null;
	return constancia.cuerpo.slice('encuentro fijado:'.length).trim() || null;
}
