/**
 * @module charla
 * @description Charla privada de mercado (AUD-mercado): los posts de mercado
 *              no tienen comentarios públicos; en su lugar se abre el MD con
 *              el vendedor y se envía el mensaje automático de disponibilidad.
 */
import { goto } from '$app/navigation';
import { mensajesApi } from '$lib/features/mensajes/api';
import { shareUrl, loginRedirect } from '$lib/features/postas';
import { shortTitle } from '$lib/contracts/doc';
import { session, toast } from '$lib/stores.svelte';
import type { Post } from '$lib/dominio/post';

/** Abre el MD con el autor y manda el "¿sigue disponible?"; sin sesión va a login. */
export const startChat = async (post: Post): Promise<void> => {
	if (!session.isAuthenticated()) {
		await goto(loginRedirect(post.id));
		return;
	}
	try {
		const cuerpo = `Hola @${post.author_username}, ¿sigue disponible «${shortTitle(post.doc)}»?\n${shareUrl(post.id)}`;
		const { conversacion_id: conversationId } = await mensajesApi.enviar(post.author_username, cuerpo, undefined, post.id);
		await goto(`/mensajes?conv=${conversationId}`);
	} catch (e) {
		toast.error(e, 'abrir la charla.');
	}
};
