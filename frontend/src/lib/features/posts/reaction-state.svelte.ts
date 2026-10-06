// RESPONSIBILITY: estado vivo de reacciones por post (counts + mías + toggle
// optimista), compartido entre tarjeta y detalle para no duplicar la lógica.

import { reactionsApi } from '$lib/features/posts/api';
import { toast } from '$lib/stores/toast.svelte';

type Options = {
	/** Pide sesión (redirige a /login si falta); sin esto no se reacciona. */
	requireSession: () => Promise<boolean>;
	/** Avisa al padre tras un toggle logrado (recarga o refresco). */
	avisar?: () => void;
};

/** Crea el estado de reacciones de un post (counts, mías, alternar). */
export const createReactions = (idPost: () => string | null, options: Options) => {
	let counts = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);

	/** Copia counts + mías desde la posta (feed o detalle recién cargado). */
	const sincronizar = (c: Record<string, number>, m: string[]): void => {
		counts = { ...c };
		mias = [...m];
	};

	/** Alterna mi reacción con update optimista; sin sesión pide entrar. */
	const alternar = async (emoji: string): Promise<void> => {
		const id = idPost();
		if (!id || !(await options.requireSession())) return;
		try {
			if (mias.includes(emoji)) {
				await reactionsApi.sacar(id, emoji);
				mias = mias.filter((x) => x !== emoji);
				counts = { ...counts, [emoji]: Math.max(0, (counts[emoji] ?? 0) - 1) };
			} else {
				await reactionsApi.reaccionar(id, emoji);
				mias = [...mias, emoji];
				counts = { ...counts, [emoji]: (counts[emoji] ?? 0) + 1 };
			}
			options.avisar?.();
		} catch (e) {
			toast.error(e, 'registrar');
		}
	};

	return {
		counts: () => counts,
		mias: () => mias,
		sincronizar,
		alternar
	};
};
