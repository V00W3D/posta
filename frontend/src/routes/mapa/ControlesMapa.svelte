<!--
TYPE: Functional
ROLE: Controles del mapa (UI-11 BD): acercar, alejar e ir a mi cubo.
RESPONSIBILITY: Emitir zoom y centrado; sin explorar, pantalla completa ni indicador.
-->
<script lang="ts">
	/**
	 * @component ControlesMapa
	 * @description Grupo vertical de 40 px (Plus, Minus y LocateFixed
	 * condicional) con aria-label y title.
	 */
	type Props = {
		mostrarMiCubo: boolean;
		onzoom: (delta: 1 | -1) => void;
		oncentrar: () => void;
	};
	let { mostrarMiCubo, onzoom, oncentrar }: Props = $props();
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	const btn = 'flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-ink-300 bg-paper-raised shadow-sm';
</script>

<div class="pointer-events-auto z-mapa-overlay flex flex-col gap-1" role="toolbar" aria-label="Controles del mapa">
	<button type="button" class={btn} aria-label="Acercar" title="Acercar" onclick={() => onzoom(1)}><Icon name="Plus" /></button>
	<button type="button" class={btn} aria-label="Alejar" title="Alejar" onclick={() => onzoom(-1)}><Icon name="Minus" /></button>
	{#if mostrarMiCubo}
		<button type="button" class={btn} aria-label="Ir a mi cubo" title="Ir a mi cubo" onclick={oncentrar}><Icon name="LocateFixed" /></button>
	{/if}
</div>
