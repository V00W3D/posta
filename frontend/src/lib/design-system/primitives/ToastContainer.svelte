<script lang="ts">
	/**
	 * @component ToastContainer
	 * @description Contenedor de notificaciones — tarjetas con fondo neutro y
	 *              una barra de acento a la izquierda (no bloques de color
	 *              sólido tipo alerta de sistema operativo). Se renderiza una
	 *              vez en el layout y muestra los toasts activos del store.
	 */

	import { toast } from '$lib/stores/toast.svelte';
	import { fly, fade } from 'svelte/transition';
	import Icono, { type NombreIcono } from '$lib/design-system/primitives/Icono.svelte';

	const icons: Record<string, NombreIcono> = {
		info: 'Info',
		success: 'CircleCheck',
		error: 'CircleX',
		warning: 'TriangleAlert'
	};

	const accents: Record<string, string> = {
		info: 'var(--color-ink-600)',
		success: 'var(--color-success)',
		error: 'var(--color-danger)',
		warning: 'var(--color-warning)'
	};
</script>

<div class="fixed top-4 right-4 z-toast flex w-full flex-col gap-2" style="max-width: 360px;" aria-live="polite">
	{#each toast.list as t (t.id)}
		{@const rol = t.type === 'error' ? 'alert' : 'status'}
		<div
			class="flex items-start gap-3 border border-ink-300 bg-paper-raised py-3 pr-3 pl-4 text-body shadow-md"
			style="width: 360px; max-width: calc(100vw - 2rem); border-left: 3px solid {accents[t.type]}; border-radius: var(--radius-sm);"
			role={rol}
			in:fly={{ x: 24, duration: 160 }}
			out:fade={{ duration: 120 }}
		>
			<span style="color: {accents[t.type]}; margin-top: 2px; flex-shrink: 0; display: inline-flex;" aria-hidden="true">
				<Icono nombre={icons[t.type]} />
			</span>
			<span class="line-clamp-2 flex-1 text-ink-900">{t.message}</span>
			{#if t.accion}
				<button
					class="shrink-0 cursor-pointer text-body font-semibold text-brand hover:underline"
					onclick={() => {
						t.onaccion?.();
						toast.dismiss(t.id);
					}}
				>
					{t.accion}
				</button>
			{/if}
			<button
				class="mt-0.5 shrink-0 cursor-pointer text-ink-600 transition-colors hover:text-ink-900"
				onclick={() => toast.dismiss(t.id)}
				aria-label="Cerrar"
			>
				<Icono nombre="X" />
			</button>
		</div>
	{/each}
</div>
