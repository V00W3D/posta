/**
 * @module confirm
 * @description Confirmaciones promise-based — un solo host en el layout
 *              reemplaza el Modal embebido en cada tarjeta (N modales, 2N
 *              listeners, N effects escribiendo body.overflow).
 *
 * @example
 * ```ts
 * import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
 * if (await confirmDialog.request({ title: 'Borrar', message: '¿Seguro?' })) {
 *   await borrar(id);
 * }
 * ```
 */

/** Pedido de confirmación: título, mensaje y textos/estilo opcionales del diálogo. */
export type ConfirmRequest = {
	title: string;
	message: string;
	/** Texto del botón de aceptar (default: 'Aceptar'). */
	okLabel?: string;
	/** Texto del botón de cancelar (default: 'Cancelar'). */
	cancelLabel?: string;
	/** Estilo peligro en el botón de aceptar (default: false). */
	danger?: boolean;
	/** Si se indica, exige escribir este texto para habilitar el aceptar (p. ej. 'BAJA'). */
	textoConfirmacion?: string;
};

type Pending = Required<Omit<ConfirmRequest, 'danger' | 'textoConfirmacion'>> & {
	danger: boolean;
	textoConfirmacion: string | null;
	resolve: (value: boolean) => void;
};

let current = $state<Pending | null>(null);

/** Atajo: pide confirmación y ante cualquier fallo responde false.
 * @param opts - Lo mismo que request.
 * @returns True solo si el usuario aceptó.
 */
/** Símbolo exportado `askConfirm`. */
export const askConfirm = (opts: ConfirmRequest): Promise<boolean> =>
	confirmDialog.request(opts).catch(() => false);

/** Diálogo de confirmación global: request + estado + resolución. */
export const confirmDialog = {
	/** Request pendiente (`null` si no hay diálogo abierto). */
	getCurrent: (): Pending | null => current,

	/**
	 * Abre el diálogo y resuelve `true`/`false` según el botón.
	 *
	 * Si ya hay uno abierto lo rechaza con error explícito (el llamador
	 * decide: encolar o avisar); nunca se resuelve `false` silencioso.
	 */
	request(opts: ConfirmRequest): Promise<boolean> {
		if (current) return Promise.reject(new Error('Ya hay una confirmación abierta'));
		return new Promise<boolean>((resolve) => {
			current = {
				title: opts.title,
				message: opts.message,
				okLabel: opts.okLabel ?? 'Aceptar',
				cancelLabel: opts.cancelLabel ?? 'Cancelar',
				danger: opts.danger ?? false,
				textoConfirmacion: opts.textoConfirmacion ?? null,
				resolve
			};
		});
	},

	/** Acepta el diálogo pendiente. */
	accept(): void {
		current?.resolve(true);
		current = null;
	},

	/** Cancela el diálogo pendiente. */
	cancel(): void {
		current?.resolve(false);
		current = null;
	}
};
