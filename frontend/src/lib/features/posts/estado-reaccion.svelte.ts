// RESPONSIBILITY: estado vivo de reacciones por post (conteos + mías + toggle
// optimista), compartido entre tarjeta y detalle para no duplicar la lógica.

import { reactionsApi } from '$lib/features/posts/api';
import { toast } from '$lib/stores/toast.svelte';

type Opciones = {
	/** Pide sesión (redirige a /login si falta); sin esto no se reacciona. */
	exigirSesion: () => Promise<boolean>;
	/** Avisa al padre tras un toggle logrado (recarga o refresco). */
	avisar?: () => void;
};

/** Crea el estado de reacciones de un post (conteos, mías, alternar). */
export const crearReacciones = (idPost: () => string | null, opciones: Opciones) => {
	let conteos = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);

	/** Copia conteos + mías desde la posta (feed o detalle recién cargado). */
	const sincronizar = (c: Record<string, number>, m: string[]): void => {
		conteos = { ...c };
		mias = [...m];
	};

	/** Alterna mi reacción con update optimista; sin sesión pide entrar. */
	const alternar = async (emoji: string): Promise<void> => {
		const id = idPost();
		if (!id || !(await opciones.exigirSesion())) return;
		try {
			if (mias.includes(emoji)) {
				await reactionsApi.sacar(id, emoji);
				mias = mias.filter((x) => x !== emoji);
				conteos = { ...conteos, [emoji]: Math.max(0, (conteos[emoji] ?? 0) - 1) };
			} else {
				await reactionsApi.reaccionar(id, emoji);
				mias = [...mias, emoji];
				conteos = { ...conteos, [emoji]: (conteos[emoji] ?? 0) + 1 };
			}
			opciones.avisar?.();
		} catch (e) {
			toast.error(e, 'registrar');
		}
	};

	return {
		get conteos() {
			return conteos;
		},
		get mias() {
			return mias;
		},
		sincronizar,
		alternar
	};
};
