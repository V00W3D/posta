<script lang="ts">
	/**
	 * @component ToastContainer
	 * @description Contenedor de notificaciones toast — se renderiza una vez
	 *              en el layout y muestra los toasts activos del store.
	 *              Posicionado fijo arriba a la derecha.
	 */

	import { getToasts, dismissToast } from '$lib/stores/toast.svelte';
	import { Info, CheckCircle, XCircle, AlertTriangle } from '@lucide/svelte';

	const icons = {
		info: Info,
		success: CheckCircle,
		error: XCircle,
		warning: AlertTriangle
	};

	const colors: Record<string, string> = {
		info: 'bg-ink-600 text-white',
		success: 'bg-success text-white',
		error: 'bg-danger text-white',
		warning: 'bg-warning text-ink-900'
	};
</script>

<div class="fixed right-4 top-4 z-[100] flex flex-col gap-2" aria-live="polite">
	{#each getToasts() as toast (toast.id)}
		{@const Icon = icons[toast.type]}
		<div
			class="flex items-center gap-2 rounded-[var(--radius-md)] px-4 py-3 text-body font-medium shadow-md {colors[toast.type]}"
			role="alert"
		>
			<Icon size={18} />
			<span>{toast.message}</span>
			<button
				class="ml-2 opacity-70 hover:opacity-100 cursor-pointer"
				onclick={() => dismissToast(toast.id)}
				aria-label="Cerrar"
			>
				<XCircle size={16} />
			</button>
		</div>
	{/each}
</div>
