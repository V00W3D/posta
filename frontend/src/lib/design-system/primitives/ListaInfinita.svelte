<!--
TYPE: Functional
ROLE: Lista infinita con umbral 600px y fin visible
RESPONSIBILITY: Dispara onmas al acercarse al final; muestra fin/error
MAIN OPERATION: IntersectionObserver a 600px (rootMargin) + "Ya viste todo por hoy"
-->
<script lang="ts">
	/**
	 * @component ListaInfinita
	 * @description Carga la página siguiente a 600 px del final
	 *              (`rootMargin: 600px`). Al final: "Ya viste todo por hoy"
	 *              (`caption`, centrado). Si falla: botón "Reintentar".
	 */
	import type { Snippet } from 'svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	interface Props {
		cargandoMas: boolean;
		hayMas: boolean;
		errorMas?: string | null;
		onmas: () => void;
		onreintentar?: () => void;
		children: Snippet;
	}

	let { cargandoMas, hayMas, errorMas = null, onmas, onreintentar, children }: Props =
		$props();
	let centinela = $state<HTMLElement | null>(null);

	// Propósito: precargar 600 px antes del final sin scroll manual.
	// Si falla (sin IntersectionObserver), no precarga; igual hay botón.
	$effect(() => {
		if (!centinela || typeof IntersectionObserver === 'undefined') return;
		const obs = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting && hayMas && !cargandoMas && !errorMas) onmas();
			},
			{ rootMargin: '600px' }
		);
		obs.observe(centinela);
		return () => obs.disconnect();
	});
</script>

<div>
	{@render children()}
	<div bind:this={centinela} aria-hidden="true" style="height: 1px;"></div>
	{#if cargandoMas}
		<p class="py-4 text-center text-caption text-ink-600" aria-busy="true" role="status">
			Cargando más…
		</p>
	{:else if errorMas}
		<div class="py-4 text-center">
			<Button variant="secondary" onclick={() => (onreintentar ?? onmas)()}>Reintentar</Button>
		</div>
	{:else if !hayMas}
		<p class="py-6 text-center text-caption text-ink-600">Ya viste todo por hoy</p>
	{/if}
</div>
