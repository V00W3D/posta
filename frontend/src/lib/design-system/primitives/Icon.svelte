<script lang="ts">
	/**
	 * @component Icon
	 * @description Wrapper genérico para íconos lucide-svelte. Centraliza
	 *              el tamaño y color por defecto para que los componentes
	 *              no importen lucide directamente.
	 *
	 * @prop {string} nombre - Nombre del ícono lucide (ej. 'map-pin', 'plus').
	 * @prop {number} [size=20] - Tamaño en px.
	 * @prop {string} [color='currentColor'] - Color del trazo.
	 */
	import * as icons from 'lucide-svelte';

	let {
		nombre,
		size = 20,
		color = 'currentColor'
	}: {
		nombre: string;
		size?: number;
		color?: string;
	} = $props();

	// @ts-expect-error lucide exports dynamic icons
	const Component = icons[nombre.split('-').map((w, i) => i === 0 ? w : w[0].toUpperCase() + w.slice(1)).join('')];
</script>

{#if Component}
	<Component {size} {color} />
{/if}
