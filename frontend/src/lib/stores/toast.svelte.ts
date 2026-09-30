/**
 * @module toast
 * @description Store de notificaciones toast — reemplaza window.alert/confirm
 *              con feedback no invasivo. Cada toast tiene id, tipo, mensaje y
 *              TTL; se apilan y se autoeliminan. Se expone como objeto.
 *
 * @example
 * ```svelte
 * <script>
 *   import { toast } from '$lib/stores/toast.svelte';
 * </script>
 * <button onclick={() => toast.show('success', '¡Posta publicado!')}>
 *   Publicar
 * </button>
 * ```
 */

export interface Toast {
	id: number;
	type: 'info' | 'success' | 'error' | 'warning';
	message: string;
	/** Acción opcional ("Deshacer"): etiqueta + callback. */
	accion?: string;
	onaccion?: () => void;
}

let list = $state<Toast[]>([]);
let nextId = 0;

/** Máximo de toasts visibles a la vez. */
const MAX_TOASTS = 4;

/** Timer de autoeliminación por id (para cancelarlo en dismiss/rearme). */
const timers = new Map<number, ReturnType<typeof setTimeout>>();

/** (Re)arma el auto-dismiss de un toast. */
function rearmar(id: number, ttl: number): void {
	const previo = timers.get(id);
	if (previo !== undefined) clearTimeout(previo);
	timers.set(
		id,
		setTimeout(() => toast.dismiss(id), ttl)
	);
}

/** Cola de toasts: lista, show y dismiss. */
export const toast = {
	/** Toasts activos (para renderizar). */
	get list(): Toast[] {
		return list;
	},

	/**
	 * Agrega un toast con autoeliminación.
	 *
	 * Dedupe: mismo tipo + mensaje activo no duplica (renueva el TTL).
	 * Cap: máximo 4 visibles; el más viejo sale al entrar uno nuevo.
	 *
	 * @param type - Tipo de notificación.
	 * @param message - Mensaje visible.
	 * @param ttl - Tiempo de vida en ms (default: 4000).
	 * @returns El id (útil para dismiss manual).
	 */
	show(type: Toast['type'], message: string, ttl: number = 4000, accion?: string, onaccion?: () => void): number {
		const dup = list.find((t) => t.type === type && t.message === message);
		if (dup) {
			rearmar(dup.id, ttl);
			return dup.id;
		}
		const id = nextId++;
		list = [...list.slice(-(MAX_TOASTS - 1)), { id, type, message, accion, onaccion }];
		rearmar(id, ttl);
		return id;
	},

	/** Elimina un toast por id (cancela su autoeliminación). */
	dismiss(id: number): void {
		const t = timers.get(id);
		if (t !== undefined) {
			clearTimeout(t);
			timers.delete(id);
		}
		list = list.filter((t) => t.id !== id);
	}
};
