// TYPE: Pure
// ROLE: Recibo de venta de la charla (DEAL-01)
// RESPONSIBILITY: Derivar comprador, monto y encuentro del hilo para la
// constancia automática que se publica al marcar completada una venta.
// MAIN OPERATION: receiptOf + receiptText (sin IO, sin fechas: el servidor
// sella created_at del mensaje constancia).

import type { Post, PostMessage } from '$lib/domain/post';
import { shortTitle } from '$lib/contracts/doc';
import { encuentroFijadoDe } from './conversation';
import { messageApi, postsApi } from './api';

/** Datos del trato extraídos del hilo (monto null = no hubo oferta con precio). */
export type DealReceipt = {
	buyer: string;
	amount: string | null;
	meetup: string | null;
};

type ThreadRow = Pick<PostMessage, 'cuerpo' | 'author_id' | 'author_username'>;

const OFFER_RX = /^Te ofrezco \$(.+?)\s*$/;

/** Último trato del hilo: última oferta con precio + encuentro fijado, si hay. */
export const receiptOf = (
	rows: ThreadRow[],
	sellerId: string,
	items: Parameters<typeof encuentroFijadoDe>[0]
): DealReceipt | null => {
	const others = rows.filter((m) => m.author_id !== sellerId && m.author_username);
	if (!others.length) return null;
	const offers = others.filter((m) => OFFER_RX.test(m.cuerpo.trim()));
	const last = offers[offers.length - 1];
	const buyer = last?.author_username ?? others[others.length - 1]?.author_username;
	if (!buyer) return null;
	const amount = last ? (last.cuerpo.trim().match(OFFER_RX)?.[1] ?? null) : null;
	const bodies = rows.map((m) => ({ cuerpo: m.cuerpo }));
	return { buyer, amount, meetup: encuentroFijadoDe(items, bodies) };
};

/** Texto de la constancia (lo publica el autor al marcar completada). */
export const receiptText = (title: string, receipt: DealReceipt): string => {
	const price = receipt.amount ? ` por $${receipt.amount}` : ' (monto no registrado en la charla)';
	const place = receipt.meetup ? `. Encuentro: ${receipt.meetup}` : '';
	return `Recibo · constancia automática: «${title}» se entregó a @${receipt.buyer}${price}${place}.`;
};

/**
 * Resuelve la posta y deja el recibo si es venta con trato; punto único de cierre.
 * @returns El mensaje recibo publicado, o null si no correspondía.
 */
export const resolveWithReceipt = async (post: Post): Promise<PostMessage | null> => {
	await postsApi.resolver(post.id);
	if (post.canal !== 'mercado') return null;
	const rows = await messageApi.list(post.id, 200, 0);
	const receipt = receiptOf(rows, post.author_id, post.items ?? []);
	if (!receipt) return null;
	const out = await messageApi.crear(post.id, receiptText(shortTitle(post.doc), receipt));
	return out.mensaje;
};
