// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).
import {DocBlock, shortTitle} from '$lib/contracts/doc';
import type {Post, PostItem, PostMessage} from '$lib/domain/post';
import {messageApi, postsApi} from './api';
import {encuentroFijadoDe} from './conversation';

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


// ── routes:filtros.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura de filtros del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?canal&q&origen&...) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros + toApiFilters.

/** Canales del muro (CANAL-01). `global` es el canal de Todo: no tiene tab propia. */
const VALID_CANALES = ['global', 'mercado', 'eventos', 'ayuda', 'alertas', 'sistema'] as const;
type Canal = (typeof VALID_CANALES)[number];

/** Operaciones del canal mercado. */
export const OPERACIONES = ['compra', 'venta', 'permuta', 'servicio', 'trabajo'] as const;

/** Contenidos filtrables (?con=): etiquetas que ve el usuario. */
export const CONTENT_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
	{ id: 'fotos', label: 'Fotos' },
	{ id: 'videos', label: 'Videos' },
	{ id: 'audio', label: 'Audio' },
	{ id: 'encuestas', label: 'Encuestas' }
];

const CONTENT_IDS = new Set(CONTENT_OPTIONS.map((c) => c.id));

/** Lee ?con=fotos,videos (+ legado foto=1) como lista válida. */
export const parseContentFilter = (params: URLSearchParams): string[] => {
	const out = (params.get('con') ?? '').split(',').map((t) => t.trim().toLowerCase()).filter((t) => CONTENT_IDS.has(t));
	if (['1', 'true', 'si', 'sí'].includes((params.get('foto') ?? '').toLowerCase()) && !out.includes('fotos')) out.push('fotos');
	return [...new Set(out)];
};

/** Query del feed UI-07. `canal` y `origen` viven en las tabs; el resto en el panel. */
export type FeedQuery = {
	canal: Canal | null;
	q: string;
	origen: 'todo' | 'siguiendo';
	author: string;
	group: string;
	since: string;
	until: string;
	con: string[];
	precioMin: string;
	precioMax: string;
	operacion: string;
	lugar: string;
};

/** Propósito: leer la URL (?canal=&q=&origen=&autor=&grupo=&desde=&hasta=&con=&foto=&precio_min=&precio_max=&operacion=&lugar=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const raw = params.get('canal')?.trim() ?? '';
	const canal: Canal | null = (VALID_CANALES as readonly string[]).includes(raw)
		? (raw as Canal)
		: null;
	const rawOp = params.get('operacion')?.trim().toLowerCase() ?? '';
	return {
		canal,
		q: params.get('q')?.trim() ?? '',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo',
		author: params.get('autor')?.trim() ?? '',
		group: params.get('grupo')?.trim() ?? '',
		since: params.get('desde')?.trim() ?? '',
		until: params.get('hasta')?.trim() ?? '',
		con: parseContentFilter(params),
		precioMin: params.get('precio_min')?.trim() ?? '',
		precioMax: params.get('precio_max')?.trim() ?? '',
		operacion: (OPERACIONES as readonly string[]).includes(rawOp) ? rawOp : '',
		lugar: params.get('lugar')?.trim() ?? ''
	};
};

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Record<string, string | undefined>
): string => {
	const query = new URLSearchParams(base.toString());
	for (const [key, value] of Object.entries(patch)) {
		if (value) query.set(key, value);
		else query.delete(key);
	}
	// Legado: nunca escribir `cat`, `categoria`, `prop`, `zona`, `orden` ni
	// `vencen-pronto`: las publicaciones no caducan y el muro es Recientes.
	for (const legacy of ['cat', 'categoria', 'prop', 'zona', 'orden', 'vencen-pronto']) query.delete(legacy);
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
};

/** Propósito: cuántos filtros del panel hay (las tabs no cuentan: tienen su propio activo). */
export const contarFiltros = (query: FeedQuery): number => {
	return (
		(query.q ? 1 : 0) +
		(query.author ? 1 : 0) +
		(query.group ? 1 : 0) +
		(query.since ? 1 : 0) +
		(query.until ? 1 : 0) +
		(query.con.length > 0 ? 1 : 0) +
		(query.precioMin ? 1 : 0) +
		(query.precioMax ? 1 : 0) +
		(query.operacion ? 1 : 0) +
		(query.lugar ? 1 : 0)
	);
};

/** Propósito: mapea la query de la URL a los filtros del cliente del feed. */
export const toApiFilters = (fq: FeedQuery): Record<string, string | boolean> => {
	const out: Record<string, string | boolean> = {};
	if (fq.canal) out['canal'] = fq.canal;
	if (fq.q) out['q'] = fq.q;
	if (fq.origen === 'siguiendo') out['origen'] = 'siguiendo';
	if (fq.author) out['autor'] = fq.author;
	if (fq.group) out['grupo'] = fq.group;
	if (fq.since) out['desde'] = fq.since;
	if (fq.until) out['hasta'] = fq.until;
	if (fq.con.length > 0) out['con'] = fq.con.join(',');
	if (fq.precioMin) out['precio_min'] = fq.precioMin;
	if (fq.precioMax) out['precio_max'] = fq.precioMax;
	if (fq.operacion) out['operacion'] = fq.operacion;
	if (fq.lugar) out['lugar'] = fq.lugar;
	return out;
};

/** Scroll preservado: vive en `$lib/utils` (lo usan feed y tarjetas). */


// ── routes:guardados.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-22): quitadas con Deshacer.
// RESPONSIBILITY: Quitar, reponer y detectar no disponibles.
// MAIN OPERATION: quitarDeLista + reponerEnIndice + esGris.

/** Ventana de Deshacer tras quitar una guardada (CU-UI-22-01: 5 s). */
export const DESHACER_MS = 5000;

/** Saca una quitada de la lista y devuelve su índice (-1 si no estaba). Puro y testeable. */
export const quitarDeLista = (list: Post[], id: string): { resto: Post[]; indice: number } => {
	const indice = list.findIndex((x) => x.id === id);
	if (indice < 0) return { resto: [...list], indice: -1 };
	return { resto: list.filter((x) => x.id !== id), indice };
}

/** Repone una posta en su posición original (Deshacer). Puro y testeable. */
export const reponerEnIndice = (list: Post[], post: Post, indice: number): Post[] => {
	const copia = [...list];
	copia.splice(Math.min(Math.max(indice, 0), copia.length), 0, post);
	return copia;
}

/**
 * Tarjeta gris «Este posta ya no está» (CU-UI-22-01): la publicación borrada o
 * no visible no llega del GET /cuenta/guardados; la que llega marcada como
 * no disponible se pinta gris con Quitar en vez de posta.
 */
/** true si la guardada ya no está disponible (borrada o invisible). */
export const esGris = (p: Post): boolean => {
	return p.disponible === false;
}
