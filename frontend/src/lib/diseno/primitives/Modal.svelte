<script module lang="ts">
	// Contador de modales abiertos + un solo listener de Escape global:
	// N modales ya no ponen N handlers ni se pisan el overflow del body.
	// Solo el último abierto responde a Escape (los de abajo quedan quietos).
	let abiertos = 0;
	let escapeInstalado = false;
	const pila: Array<() => void> = [];
</script>

<script lang="ts">
	/**
	 * @component Modal
	 * @description Panel modal accesible — foco atrapado, cierre con Escape,
	 *              click fuera y transición sutil. Diseño sobrio (dossier):
	 *              borde fino, sombra mínima, radios casi rectos.
	 *              Contenido con scroll independiente del panel.
	 *
	 * @prop {boolean} open - Estado de apertura (bindeable).
	 * @prop {string} [title] - Título del panel (opcional).
	 * @prop {() => void} [onclose] - Callback al cerrar.
	 */

	import { onMount } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { motionMs } from '$lib/utils';
	import type { Snippet } from 'svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';

	type Props = {
		open: boolean;
		title?: string;
		/** normal 440 px (DIS-10) · formulario 640 px · panoramica 1024 px. */
		ancho?: 'normal' | 'formulario' | 'panoramica';
		/** Si es true, Esc y clic en el fondo no cierran (p. ej. mientras se envía). */
		bloqueante?: boolean;
/** Si es true, el diálogo es de alert (confirmaciones): role alertdialog. */
		alert?: boolean;
		onclose?: () => void;
		children: Snippet;
		/** Pie con acciones (derecha; secundaria a la izquierda de la principal). */
		pie?: Snippet;
	};

	let { open = $bindable(false), title, ancho = 'normal', bloqueante = false, alert = false, onclose, children, pie }: Props =
		$props();
	let panelEl = $state<HTMLElement | null>(null);
	let telon: HTMLElement | null = $state(null);
	let disparador: HTMLElement | null = null;

	// Propósito: el telón vive en body (portal manual), no donde se usa el
	// Modal — así ningún ancestro con `transform` rompe el `fixed`.
	$effect(() => {
		if (open && telon && typeof document !== 'undefined') {
			document.body.appendChild(telon);
			return () => {
				telon?.remove();
			};
		}
	});

	// Propósito: solo el último modal de la pila responde a Escape; si está
	// bloqueante (enviando) no cierra. El foco vuelve al disparador al cerrar.
	// Si está bloqueante no cierra (salvo enviando dice UI-20: Esc+fondo no cierran).
	const instalarEscape = (): void => {
		if (escapeInstalado || typeof document === 'undefined') return;
		escapeInstalado = true;
		document.addEventListener('keydown', (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			const cerrarUltimo = pila[pila.length - 1];
			if (!cerrarUltimo) return;
			e.preventDefault();
			cerrarUltimo();
		});
	}

	const close = () => {
		if (bloqueante) return;
		open = false;
		onclose?.();
	}

	const handleBackdrop = (e: MouseEvent) => {
		if (e.target === e.currentTarget) close();
	}

	onMount(() => {
		const trapFocus = (e: KeyboardEvent) => {
			if (!open || !panelEl || e.key !== 'Tab') return;
			const focusable = panelEl.querySelectorAll<HTMLElement>(
				'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
			);
			if (focusable.length === 0) return;
			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}
		document.addEventListener('keydown', trapFocus);
		return () => document.removeEventListener('keydown', trapFocus);
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		if (open) {
			instalarEscape();
			pila.push(close);
			disparador = document.activeElement as HTMLElement | null;
			abiertos++;
			if (abiertos === 1) document.body.style.overflow = 'hidden';
			// Autofocus mínimo: primer foco posible dentro del panel.
			queueMicrotask(() => {
				const selector =
					'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
				const marcado = panelEl?.querySelector<HTMLElement>('[autofocus]');
				const focos = [...(panelEl?.querySelectorAll<HTMLElement>(selector) ?? [])];
				const seguro = focos.find((el) => !el.classList.contains('bg-danger')) ?? focos[0];
				(marcado ?? seguro ?? panelEl)?.focus();
			});
		} else {
			const i = pila.lastIndexOf(close);
			if (i >= 0) pila.splice(i, 1);
			if (abiertos > 0) {
				abiertos--;
				if (abiertos === 0) document.body.style.overflow = '';
			}
			disparador?.focus();
			disparador = null;
		}
		return () => {
			const i = pila.lastIndexOf(close);
			if (i >= 0) {
				pila.splice(i, 1);
				if (abiertos > 0) {
					abiertos--;
					if (abiertos === 0 && typeof document !== 'undefined') {
						document.body.style.overflow = '';
					}
				}
			}
		};
	});
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
	<div
		bind:this={telon}
		role="presentation"
		class="fixed inset-0 z-hoja flex items-end justify-center sm:items-center"
		style="background-color: var(--color-scrim); backdrop-filter: blur(2px);"
		onclick={handleBackdrop}
		transition:fade={{ duration: motionMs(140) }}
	>
		<div
			bind:this={panelEl}
			role={alert ? 'alertdialog' : 'dialog'}
			aria-modal="true"
			aria-label={title ?? 'Diálogo'}
			tabindex="-1"
			class="modal-panel flex max-h-[92vh] w-full flex-col round-t-lg border border-b-0
				border-ink-300 bg-paper-raised
				shadow-lg sm:max-h-[85vh] sm:round-lg sm:border-b"
			style="max-width: {ancho === 'panoramica' ? '64rem' : ancho === 'formulario' ? 'var(--container-reading)' : 'var(--container-form-lg)'};"
			transition:fly={{ duration: motionMs(220), y: 12 }}
		>
			{#if title}
				<div
					class="flex shrink-0 items-center justify-between border-b border-ink-300 px-6 py-4"
				>
					<h2 class="font-display text-display-sm font-semibold text-ink-900">
						{title}
					</h2>
					<button
						type="button"
						class="flex h-11 w-11 cursor-pointer items-center justify-center round-md text-ink-600 transition-colors hover:bg-ink-200 hover:text-ink-900"
						onclick={close}
						aria-label="Cerrar"
					>
						<Icon name="X" />
					</button>
				</div>
			{/if}

			<div class="min-h-0 flex-1 overflow-y-auto px-6 py-4">
				{@render children()}
			</div>
			{#if pie}
				<div
					class="flex shrink-0 items-center justify-end gap-2 border-t border-ink-300 px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4"
				>
					{@render pie()}
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* En el teléfono el diálogo se apoya en el borde inferior: sin esto, el
	   gesto del sistema o la barra de inicio tapan la última acción. */
	.modal-panel {
		padding-bottom: env(safe-area-inset-bottom);
	}
	@media (min-width: 640px) {
		.modal-panel {
			padding-bottom: 0;
		}
	}
</style>
