<script lang="ts">
	/**
	 * @component DeviceIcon
	 * @description Dibuja la forma del dispositivo (escritorio, teléfono, tablet)
	 * con trazos propios, sin depender de logos de marca.
	 */
	type Forma = 'escritorio' | 'movil' | 'tablet' | 'desconocido';

	let { forma, tamano = 20 }: { forma: Forma; tamano?: number } = $props();
	const comun = $derived({
		width: tamano,
		height: tamano,
		viewBox: '0 0 24 24',
		fill: 'none',
		stroke: 'currentColor',
		'stroke-width': 1.75,
		'stroke-linecap': 'round' as const,
		'stroke-linejoin': 'round' as const,
		'aria-hidden': true
	});
</script>

{#if forma === 'movil'}
	<svg {...comun}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>
{:else if forma === 'tablet'}
	<svg {...comun}><rect x="4.5" y="3" width="15" height="18" rx="2" /><path d="M10.5 18.5h3" /></svg>
{:else if forma === 'escritorio'}
	<svg {...comun}><rect x="2.5" y="4" width="19" height="12.5" rx="1.5" /><path d="M8.5 20h7M12 16.5V20" /></svg>
{:else}
	<svg {...comun}><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17" /></svg>
{/if}
