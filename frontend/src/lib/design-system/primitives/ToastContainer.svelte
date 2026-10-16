<script lang="ts">
	/**
	 * @component ToastContainer
	 * @description Contenedor de avisos emergentes (DIS-12): arriba a la derecha,
	 *              360 px, icono a la izquierda, hasta 2 líneas, acción
	 *              opcional y cierre. Errores con role="alert", resto "status".
	 *              Persisten mientras tienen el foco (pausa del auto-dismiss).
	 */

	import { toast } from '$lib/stores.svelte';
	import { fly, fade } from 'svelte/transition';
	import { motionMs } from '$lib/utils';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

	const icons: Record<string, IconName> = {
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

<div class="pointer-events-none fixed top-4 right-4 z-toast flex max-w-[calc(100vw-2rem)] flex-col items-stretch gap-2" aria-live="polite">
	{#each toast.getList() as t (t.id)}
		{@const rol = t.type === 'error' ? 'alert' : 'status'}
		<div
			class="pointer-events-auto flex items-start gap-3 round-md border border-ink-300 bg-paper-raised py-3 pr-3 pl-4 text-body shadow-md"
			style="width: 360px; max-width: calc(100vw - 2rem); border-left: 3px solid {accents[t.type]};"
			role={rol}
			onfocusin={() => toast.pausar(t.id)}
			onfocusout={() => toast.reanudar(t.id)}
			onmouseenter={() => toast.pausar(t.id)}
			onmouseleave={() => toast.reanudar(t.id)}
			in:fly={{ y: 24, duration: motionMs(160) }}
			out:fade={{ duration: motionMs(120) }}
		>
			<span style="color: {accents[t.type]}; margin-top: 2px; flex-shrink: 0; display: inline-flex;" aria-hidden="true">
				<Icon name={icons[t.type]} />
			</span>
			<span class="line-clamp-2 flex-1 text-ink-900">{t.message}</span>
			{#if t.action}
				<button
					class="shrink-0 cursor-pointer text-body font-semibold text-brand hover:underline"
					onclick={() => {
						t.onaction?.();
						toast.dismiss(t.id);
					}}
				>
					{t.action}
				</button>
			{/if}
			<button
				class="mt-0.5 shrink-0 cursor-pointer text-ink-600 transition-colors hover:text-ink-900"
				onclick={() => toast.dismiss(t.id)}
				aria-label="Cerrar"
			>
				<Icon name="X" />
			</button>
		</div>
	{/each}
</div>
