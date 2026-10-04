// TYPE: Contract
// ROLE: Scroll preservado entre lista y detalle
// RESPONSIBILITY: Guardar y consumir la posición Y en un almacenamiento
// DEFINED: SCROLL_KEY, saveScroll, consumeScroll

/** Clave del scroll preservado (CA-UI-07-02). */
export const SCROLL_KEY = 'posta-feed-scroll';

/** Propósito: guardar la posición Y actual para restaurarla al volver del detalle. */
export const saveScroll = (storage: Pick<Storage, 'setItem'>, yPos: number): void => {
	storage.setItem(SCROLL_KEY, String(Math.max(0, Math.round(yPos))));
}

/** Propósito: leer y consumir la posición guardada; null si no hay nada que restaurar. */
export const consumeScroll = (storage: Pick<Storage, 'getItem' | 'removeItem'>): number | null => {
	const raw = storage.getItem(SCROLL_KEY);
	if (raw === null) return null;
	storage.removeItem(SCROLL_KEY);
	return Number.isFinite(Number(raw)) && Number(raw) > 0 ? Number(raw) : null;
}
