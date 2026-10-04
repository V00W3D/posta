<!--
TYPE: Functional
ROLE: Indicador de pasos DIS-36 para formularios largos
RESPONSIBILITY: Fila de pasos con estado actual|completado|pendiente y versión compacta en celular
MAIN OPERATION: Renderiza pasos y avisa con onchange(id) al tocar un completado
-->
<script lang="ts">
	/**
	 * @component Stepper — Indicador de pasos DIS-36
	 * @description Fila de pasos con círculo de 24px y etiqueta small 14:
	 *              actual `ink-900` con número blanco, completado `brand`
	 *              con Check clicable, pendiente borde `ink-400` no clicable;
	 *              conector 1px `ink-200` (`brand` entre completados).
	 *              En celular se reduce a «Paso N de M» + barra de 4px.
	 *
	 * @prop {StepItem[]} pasos - Pasos con id, etiqueta y estado.
	 * @prop {(id: string) => void} onchange - Se llama con el id al tocar un paso completado.
	 */

	type StepState = 'actual' | 'completado' | 'pendiente';

/** Paso del stepper: id, label visible y estado. */
	export type StepItem = {
		id: string;
		label: string;
		estado: StepState;
	};

	type Props = {
		pasos: StepItem[];
		onchange?: (id: string) => void;
	};

	let { pasos, onchange }: Props = $props();

	// Propósito: ubica el paso actual para el «Paso N de M» y la barra móvil.
	// Si falla, usa el primer paso para no mostrar «Paso 0 de M».
	let currentIndex = $derived(Math.max(0, pasos.findIndex((p) => p.estado === 'actual')));
	// Propósito: la barra móvil mide avance completado, no posición actual.
	let avance = $derived(pasos.length <= 1 ? 1 : pasos.filter((p) => p.estado === 'completado').length / (pasos.length - 1));
</script>

<!-- Escritorio: fila de pasos con conectores -->
<nav class="hidden items-center sm:flex" aria-label="Pasos del formulario">
	{#each pasos as p, i (p.id)}
		{#if i > 0}
			<!-- Conector brand solo cuando ambos lados ya están completados -->
			<span
				aria-hidden="true"
				class="mx-1 h-px w-6 {pasos[i - 1].estado === 'completado' && p.estado !== 'pendiente'
					? 'bg-brand'
					: 'bg-ink-200'}"
			></span>
		{/if}
		{#if p.estado === 'completado'}
			<button
				type="button"
				class="flex min-h-[44px] shrink-0 items-center gap-1.5 px-2 text-small text-ink-700 hover:text-ink-900"
				onclick={() => onchange?.(p.id)}
			>
				<span
					aria-hidden="true"
					class="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white"
				>
					<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
				</span>
				{p.label}
			</button>
		{:else if p.estado === 'actual'}
			<span class="flex min-h-[44px] shrink-0 items-center gap-1.5 px-2 text-small font-semibold text-ink-900" aria-current="step">
				<span aria-hidden="true" class="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-small font-semibold text-white">
					{i + 1}
				</span>
				{p.label}
			</span>
		{:else}
			<span class="flex min-h-[44px] shrink-0 items-center gap-1.5 px-2 text-small text-ink-600" aria-disabled="true">
				<span aria-hidden="true" class="flex h-6 w-6 items-center justify-center rounded-full border border-ink-400 text-small">
					{i + 1}
				</span>
				{p.label}
			</span>
		{/if}
	{/each}
</nav>

<!-- Celular: «Paso N de M» + barra de 4px -->
<div class="flex min-h-[44px] flex-col justify-center gap-1 sm:hidden" aria-label="Pasos del formulario">
	<p class="text-small text-ink-700" role="status">Paso {currentIndex + 1} de {pasos.length}</p>
	<div class="h-1 w-full overflow-hidden rounded-full bg-ink-200" aria-hidden="true">
		<div class="h-full rounded-full bg-brand transition-all" style="width: {Math.round(avance * 100)}%"></div>
	</div>
</div>
