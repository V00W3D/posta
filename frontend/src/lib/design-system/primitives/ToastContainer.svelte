<script lang="ts">
	/**
	 * @component ToastContainer
	 * @description Contenedor de notificaciones — tarjetas con fondo neutro y
	 *              una barra de acento a la izquierda (no bloques de color
	 *              sólido tipo alerta de sistema operativo). Se renderiza una
	 *              vez en el layout y muestra los toasts activos del store.
	 */

	import { getToasts, dismissToast } from '$lib/stores/toast.svelte';
	import { fly, fade } from 'svelte/transition';
	import { Info, CheckCircle2, XCircle, AlertTriangle, X } from '@lucide/svelte';

	const icons = {
		info: Info,
		success: CheckCircle2,
		error: XCircle,
		warning: AlertTriangle
	};

	const accents: Record<string, string> = {
		info: 'var(--color-ink-600)',
		success: 'var(--color-success)',
		error: 'var(--color-danger)',
		warning: 'var(--color-warning)'
	};
</script>

<div class="fixed top-4 right-4 z-100 flex w-full max-w-xs flex-col gap-2" aria-live="polite">
	{#each getToasts() as toast (toast.id)}
		{@const Icon = icons[toast.type]}
		<div
			class="flex items-start gap-3 border border-ink-300 bg-paper-raised py-3 pr-3 pl-4 text-body shadow-md"
			style="border-left: 3px solid {accents[toast.type]}; border-radius: var(--radius-sm);"
			role="alert"
			in:fly={{ x: 24, duration: 160 }}
			out:fade={{ duration: 120 }}
		>
			<Icon size={16} style="color: {accents[toast.type]}; margin-top: 2px; flex-shrink: 0;" />
			<span class="flex-1 text-ink-900">{toast.message}</span>
			<button
				class="mt-0.5 shrink-0 cursor-pointer text-ink-600 transition-colors hover:text-ink-900"
				onclick={() => dismissToast(toast.id)}
				aria-label="Cerrar"
			>
				<X size={14} />
			</button>
		</div>
	{/each}
</div>