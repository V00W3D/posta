<script lang="ts">
	/**
	 * @component PlatformIcon
	 * @description Marca de sistema operativo con dibujos propios: ventana de
	 * cuatro cuadros, manzana, terminal, robot de Android. Sin logos ajenos.
	 */
	type Plataforma = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'chromeos' | 'desconocido';

	let { plataforma, tamano = 16 }: { plataforma: Plataforma; tamano?: number } = $props();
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

{#if plataforma === 'windows'}
	<svg {...comun}><path d="M3.5 6.2 10 5.2v6.1H3.5zM11.5 4.9 20.5 3.5v7.8h-9zM3.5 12.7H10v6.1l-6.5-1zM11.5 12.7h9v7.8l-9-1.4z" /></svg>
{:else if plataforma === 'macos' || plataforma === 'ios'}
	<svg {...comun}><path d="M15.6 12.4c0-2 1.6-3 1.7-3.1-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7s-1.6-.7-2.6-.7c-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2.1 2.6 2 1-.04 1.4-.6 2.7-.6s1.6.6 2.7.6c1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4 0-.03-2.1-.8-2.2-2.9zM13.6 6.3c.6-.7 1-1.7.9-2.7-.9.04-2 .6-2.6 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.6-1.2z" /></svg>
{:else if plataforma === 'linux' || plataforma === 'chromeos'}
	<svg {...comun}><rect x="2.5" y="4" width="19" height="16" rx="2" /><path d="M6.5 9.5 9 12l-2.5 2.5M11.5 15h5" /></svg>
{:else if plataforma === 'android'}
	<svg {...comun}><path d="M6 10.5h12v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 17.5zM8 10.5V8a4 4 0 0 1 8 0v2.5M9.5 5.2 8.6 4M14.5 5.2l.9-1.2M10 14.5h.01M14 14.5h.01" /></svg>
{:else}
	<svg {...comun}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z" /></svg>
{/if}
