// TYPE: Functional
// ROLE: Lógica pura de la conversación del detalle (UI-44)
// RESPONSIBILITY: Encuentro fijado del detalle
// MAIN OPERATION: encuentroFijadoDe

import type { PostItem, PostMessage } from '$lib/domain/post';

/** Encuentro fijado (CD): sale de los items o de la constancia del chat. */
export const encuentroFijadoDe = (
	items: PostItem[],
	messages: Pick<PostMessage, 'cuerpo'>[]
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
	const constancia = [...messages]
		.reverse()
		.find((m) => m.cuerpo.toLowerCase().startsWith('encuentro fijado:'));
	if (!constancia) return null;
	return constancia.cuerpo.slice('encuentro fijado:'.length).trim() || null;
}
