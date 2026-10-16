// TYPE: Functional
// ROLE: Cola de toasts del cliente (feedback no invasivo).
// RESPONSIBILITY: Una sola cola: lista, show, error, pausar/reanudar y dismiss.
// DEFINES: ver marcadores por bloque.
import { caida } from '$lib/voz/messages';

// ── toast.svelte.ts: toast.svelte.ts ──
/**
 * @module toast
 * @description Store de notificaciones toast — reemplaza window.alert/confirm
 *              con feedback no invasivo. Cada toast tiene id, tipo, mensaje y
 *              TTL; se apilan y se autoeliminan. Se expone como objeto.
 *              TTL por defecto: 5 s sin acción, 10 s con acción (DIS-12).
 *
 * @example
 * ```svelte
 * <script>
 *   import { toast } from '$lib/stores.svelte';
 * </script>
 * <button onclick={() => toast.show('success', '¡Publicada!')}>
 *   Publicar
 * </button>
 * ```
 */

/** Un aviso toast: id, tipo, mensaje, acción opcional y TTL efectivo en ms. */
export type Toast = {
	id: number;
	type: 'info' | 'success' | 'error' | 'warning';
	message: string;
	/** Acción opcional ("Deshacer"): etiqueta + callback. */
	action?: string;
	onaction?: () => void;
	/** TTL efectivo en ms (para reanudar tras pausa por foco). */
	ttl: number;
};

let list = $state<Toast[]>([]);
let nextId = 0;

/** Máximo de toasts visibles a la vez. */
const MAX_TOASTS = 4;

/** Timer de autoeliminación por id (para cancelarlo en dismiss/rearme). */
const timers = new Map<number, ReturnType<typeof setTimeout>>();

/** (Re)arma el auto-dismiss de un toast. */
const rearmar = (id: number, ttl: number): void => {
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
	getList: (): Toast[] => list,

	/**
	 * Agrega un toast con autoeliminación.
	 *
	 * Dedupe: mismo tipo + mensaje activo no duplica (renueva el TTL).
	 * Cap: máximo 4 visibles; el más viejo sale al entrar uno nuevo.
	 * TTL por defecto: 5 s sin acción, 10 s con acción (DIS-12).
	 *
	 * @param type - Tipo de notificación.
	 * @param message - Mensaje visible.
	 * @param ttl - Tiempo de vida en ms (default: 5000, 10000 con acción).
	 * @returns El id (útil para dismiss manual).
	 */
	show(type: Toast['type'], message: string, ttl?: number, action?: string, onaction?: () => void): number {
		const text = message?.trim() ? message : caida('operacion');
		const efectivo = ttl ?? (action ? 10_000 : 5_000);
		const dup = list.find((t) => t.type === type && t.message === text);
		if (dup) {
			dup.ttl = efectivo;
			rearmar(dup.id, efectivo);
			return dup.id;
		}
		const id = nextId++;
		list = [...list.slice(-(MAX_TOASTS - 1)), { id, type, message: text, action, onaction, ttl: efectivo }];
		rearmar(id, efectivo);
		return id;
	},

	/**
	 * Atajo de error: extrae el mensaje de lo que sea (Error, string,
	 * respuesta del backend) con respaldo de voz. Una sola forma de fallar.
	 *
	 * @param err - Lo capturado en el catch.
	 * @param key - Clave de respaldo para `caida` (default: 'operacion').
	 * @returns El id (útil para dismiss manual).
	 */
	error(err: unknown, key = 'operacion'): number {
		const message =
			err instanceof Error && err.message
				? err.message
				: typeof err === 'string' && err
					? err
					: caida(key);
		return toast.show('error', message);
	},

	/**
	 * Ejecuta y avisa: éxito con el mensaje dado, fallo con el dado.
	 * Misma forma en toda la app (antes try/catch repetido en cada acción).
	 *
	 * @param fn - Acción async.
	 * @param ok - Mensaje de éxito (null = éxito silencioso).
	 * @param mal - Mensaje de fallo ya redactado.
	 * @returns True si salió bien.
	 */
	withToast: async (fn: () => Promise<unknown>, ok: string | null, mal: string): Promise<boolean> => {
		try {
			await fn();
			if (ok) toast.show('success', ok);
			return true;
		} catch {
			toast.show('error', mal);
			return false;
		}
	},

	/** Pausa el auto-dismiss mientras el aviso tiene el foco (DIS-12). */
	pausar(id: number): void {
		const t = timers.get(id);
		if (t !== undefined) {
			clearTimeout(t);
			timers.delete(id);
		}
	},

	/** Reanuda el auto-dismiss al perder el foco (DIS-12). */
	reanudar(id: number): void {
		const item = list.find((t) => t.id === id);
		if (item !== undefined && !timers.has(id)) rearmar(id, item.ttl);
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
