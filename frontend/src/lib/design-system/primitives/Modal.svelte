<script lang="ts">
	/**
	 * @component Modal
	 * @description Modal accesible con foco atrapado, cierre con Escape,
	 *              click fuera y transiciones sutiles. Reutilizable para
	 *              confirmaciones, formularios y contenido dinámico.
	 *
	 * @prop {boolean} open - Estado de apertura (bindeable).
	 * @prop {string} [title] - Título del modal (opcional).
	 * @prop {() => void} [onclose] - Callback al cerrar.
	 */

	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		title?: string;
		onclose?: () => void;
		children: Snippet;
	}

	let { open = $bindable(false), title, onclose, children }: Props = $props();
	let modalEl = $state<HTMLElement | null>(null);

	function close() {
		open = false;
		onclose?.();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			e.preventDefault();
			close();
		}
	}

	function handleBackdrop(e: MouseEvent) {
		if (e.target === e.currentTarget) close();
	}

	// Trap focus dentro del modal cuando está abierto
	onMount(() => {
		function trapFocus(e: KeyboardEvent) {
			if (!open || !modalEl || e.key !== 'Tab') return;
			const focusable = modalEl.querySelectorAll<HTMLElement>(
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

	// Bloquear scroll del body cuando el modal está abierto
	$effect(() => {
		if (typeof document === 'undefined') return;
		if (open) {
			document.body.style.overflow = 'hidden';
		} else {
			document.body.style.overflow = '';
		}
		return () => { document.body.style.overflow = ''; };
	});
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
	<div
		role="presentation"
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		style="background-color: rgb(27 27 31 / 0.40);"
		onclick={handleBackdrop}
	>
		<div
			bind:this={modalEl}
			role="dialog"
			aria-modal="true"
			aria-label={title ?? ''}
			class="w-full max-w-md rounded-[var(--radius-lg)] bg-paper-raised p-6 shadow-lg"
		>
			{#if title}
				<h2 class="mb-4 font-display text-display-sm font-semibold text-ink-900">{title}</h2>
			{/if}
			{@render children()}
		</div>
	</div>
{/if}
