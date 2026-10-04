<!--
TYPE: Functional
ROLE: Lista infinita con umbral 600px, tope auto y fin visible
RESPONSIBILITY: Dispara onmas al acercarse al final; tras maxAuto pausa con Ver más; muestra fin/error
MAIN OPERATION: IntersectionObserver a 600px (rootMargin) + tope maxAuto (3) + "Ya viste todo por hoy"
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

	type Props = {
		cargandoMas: boolean;
		hayMas: boolean;
		errorMas?: string | null;
		onmas: () => void;
		onreintentar?: () => void;
		children: Snippet;
		/** Tope de páginas auto-cargadas antes de pedir gesto (DIS-14). */
		maxAuto?: number;
		/** Llave que reinicia el conteo (p. ej. usuario:lado). */
		listKey?: unknown;
	};

	let {
		cargandoMas,
		hayMas,
		errorMas = null,
		onmas,
		onreintentar,
		children,
		maxAuto = 3,
		listKey = null
	}: Props = $props();
	let centinela = $state<HTMLElement | null>(null);
	// Cantidad de páginas que se cargaron solas desde la última pausa.
	let autos = $state(0);
	let pausado = $derived(hayMas && autos >= maxAuto);
	// Propósito: al cambiar de lista vuelve el conteo a cero.
	$effect(() => {
		void listKey;
		autos = 0;
	});

	// Propósito: pedir la página siguiente bajo demanda tras la pausa.
	const showMore = () => {
		autos = 0;
		onmas();
	};

	// Propósito: precargar 600 px antes del final sin scroll manual.
	// Se detiene tras maxAuto páginas; sigue con el botón Ver más.
	// Si falla (sin IntersectionObserver), no precarga; igual hay botón.
	$effect(() => {
		if (!centinela || typeof IntersectionObserver === 'undefined') return;
		const obs = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting && hayMas && !cargandoMas && !errorMas && !pausado) {
					autos += 1;
					onmas();
				}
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
	{:else if pausado}
		<div class="py-4 text-center">
			<Button variant="secondary" onclick={showMore}>Ver más</Button>
		</div>
	{:else if !hayMas}
		<p class="py-6 text-center text-caption text-ink-600">Ya viste todo por hoy</p>
	{/if}
</div>
