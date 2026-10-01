<!--
TYPE: Functional
ROLE: Controles del mapa (UI-06 BD): zoom, centrar, explorar, fullscreen.
RESPONSIBILITY: Emitir acciones; el zoom y el fullscreen los aplica la página.
-->
<script lang="ts">
	/**
	 * @component ControlesMapa
	 * @description Pila vertical de 44 px (＋ − Centrar Explorar Fullscreen) con
	 * indicador de zoom. En celular solo se muestra si `compacto` es falso;
	 * la página decide qué botones deja (Mi caja + Explorar).
	 */
	interface Props {
		zoom: number;
		compacto: boolean;
		onzoom: (delta: 1 | -1) => void;
		oncentrar: () => void;
		onexplorar: () => void;
		onfullscreen: () => void;
	}
	let { zoom, compacto, onzoom, oncentrar, onexplorar, onfullscreen }: Props = $props();
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	const btn = 'flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-ink-300 bg-paper-raised text-xl font-bold shadow-md';
</script>

<div class="pointer-events-auto z-mapa-overlay flex flex-col items-end gap-1.5" role="toolbar" aria-label="Controles del mapa">
	<p class="rounded bg-paper-raised px-1.5 py-0.5 text-caption shadow" aria-live="polite">×{zoom.toFixed(1)}</p>
	{#if !compacto}
		<button type="button" class={btn} aria-label="Acercar" onclick={() => onzoom(1)}><Icono nombre="Plus" /></button>
		<button type="button" class={btn} aria-label="Alejar" onclick={() => onzoom(-1)}><Icono nombre="Minus" /></button>
		<button type="button" class={btn} aria-label="Centrar en mi caja" title="Centrar en mi caja" onclick={oncentrar}><Icono nombre="LocateFixed" /></button>
	{/if}
	<button type="button" class={btn} aria-label="Explorar una caja al azar" title="Explorar" onclick={onexplorar}><Icono nombre="Dices" /></button>
	{#if !compacto}
		<button type="button" class={btn} aria-label="Pantalla completa" title="Pantalla completa" onclick={onfullscreen}><Icono nombre="Maximize" /></button>
	{/if}
</div>
