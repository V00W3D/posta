<!--
TYPE: Functional
ROLE: Ilustraciones de estado vacío de la app
RESPONSIBILITY: Dibujar las 6 ilustraciones inline de 120x96 de DIS-18
MAIN OPERATION: Renderiza un SVG de línea según la prop `nombre`
-->
<script lang="ts">
	/**
	 * @component IlustracionVacio
	 * @description Seis dibujos de línea 120x96 en ink-300 con toque de señal.
	 */
	interface Props { nombre?: 'ciudad' | 'papelitos' | 'buzon' | 'campana' | 'marcador' | 'candado'; }
	let { nombre = 'papelitos' }: Props = $props();
</script>

<svg width="120" height="96" viewBox="0 0 120 96" role="img" aria-hidden="true" class="ilustracion-vacio text-ink-300">
	{#if nombre === 'ciudad'}
		<rect x="8" y="40" width="28" height="40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="2" />
		<rect x="46" y="24" width="28" height="56" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="2" />
		<rect x="84" y="48" width="28" height="32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="2" />
		<circle cx="60" cy="14" r="4" fill="none" stroke="var(--color-senal)" stroke-width="1.75" />
	{:else if nombre === 'papelitos'}
		<rect x="28" y="18" width="44" height="56" transform="rotate(-6 50 46)" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="2" />
		<rect x="50" y="24" width="44" height="56" transform="rotate(5 72 52)" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="2" />
		<circle cx="60" cy="30" r="3" fill="var(--color-senal)" stroke="none" />
	{:else if nombre === 'buzon'}
		<rect x="26" y="30" width="68" height="44" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="3" />
		<line x1="26" y1="42" x2="94" y2="42" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
		<circle cx="82" cy="57" r="4" fill="none" stroke="var(--color-senal)" stroke-width="1.75" />
	{:else if nombre === 'campana'}
		<path d="M60 14 C42 14 36 34 36 50 L28 60 L92 60 L84 50 C84 34 78 14 60 14 Z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
		<circle cx="60" cy="70" r="5" fill="none" stroke="var(--color-senal)" stroke-width="1.75" />
		<line x1="52" y1="78" x2="68" y2="78" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
	{:else if nombre === 'marcador'}
		<path d="M60 10 L74 34 L100 38 L81 56 L86 82 L60 68 L34 82 L39 56 L20 38 L46 34 Z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
		<circle cx="88" cy="18" r="4" fill="none" stroke="var(--color-senal)" stroke-width="1.75" />
	{:else}
		<rect x="38" y="42" width="44" height="36" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" rx="3" />
		<path d="M46 42 V32 a14 14 0 0 1 28 0 V42" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
		<circle cx="60" cy="58" r="4" fill="var(--color-senal)" stroke="none" />
	{/if}
</svg>

<style>
	.ilustracion-vacio { display: block; margin-inline: auto; }
</style>
