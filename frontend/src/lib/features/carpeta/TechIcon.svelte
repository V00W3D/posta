<script lang="ts">
	/**
	 * @component TechIcon
	 * @description Ícono oficial de una tecnología: SVG Simple Icons (CC0)
	 *              con su color oficial, o distintivo tipográfico neutro si no
	 *              existe (nunca se inventa un logo ni se usa el de otra marca).
	 *
	 *              Regla de visibilidad (documentada): los hex casi negros
	 *              (Rust, Bun, Tokio, X) usan tinta del tema para no
	 *              desaparecer en modo oscuro; los brillantes de bajo contraste
	 *              sobre blanco (Vitest, Hugging Face, Tauri, OSM) van sobre un
	 *              chip oscuro. Todo lo demás, color oficial siempre.
	 */

	import type { IconBrand } from '$lib/features/carpeta/contenido/tipos';

	type Props = {
		/** Ícono a renderizar. */
		icono: IconBrand;
		/** Nombre para aria-label. */
		name: string;
		/** Tamaño en px. */
		size?: number;
	};

	let { icono, name, size = 20 }: Props = $props();

	// Propósito: dimensionar un logo vendored (raw) inyectando el <svg
	// en el script, donde el parser de Svelte no confunde el '<' con etiqueta.
	const svgDimensionado = (svg: string, side: number): string => {
		const apertura = '<svg';
		const sizedOpen = '<svg width="' + String(side) + '" height="' + String(side) + '"';
		return svg.replace(apertura, sizedOpen);
	};
	const TINTA = new Set(['000000']);
	const CHIP_OSCURO = new Set(['00FF74', 'FFD21E', '24C8D8', '7EBC6F']);

	// Propósito: normalizar el hex una sola vez (sin # y en mayúsculas) para
	// comparar y pintar; falla el chip/tinta si el dato trae doble # o minúsculas.
	const normalizado = $derived(
		icono.tipo === 'svg' ? icono.hex.replace(/^#+/, '').toUpperCase() : ''
	);
	const modo: 'tinta' | 'chip' | 'color' = $derived(
		TINTA.has(normalizado) ? 'tinta' : CHIP_OSCURO.has(normalizado) ? 'chip' : 'color'
	);
	const fill = $derived(
		icono.tipo === 'svg'
			? modo === 'tinta'
				? 'var(--doc-tinta, currentColor)'
				: `#${normalizado}`
			: ''
	);
</script>

{#if icono.tipo === 'svg'}
	<span class:chip={modo === 'chip'}>
		<svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={name} {fill}>
			<path d={icono.path} />
		</svg>
	</span>
{:else if icono.tipo === 'raw'}
	<span class="logo-raw" style="width: {size}px; height: {size}px">{@html svgDimensionado(icono.svg, size)}</span>
{:else if icono.tipo === 'img'}
	<span class="logo-img" style="width: {size}px; height: {size}px"><img src={icono.src} alt={icono.alt} /></span>
{:else}
	<code class="distintivo" style="font-size: {Math.max(12, size * 0.6)}px">{icono.texto}</code>
{/if}

<style>
	.distintivo {
		font-family: var(--font-mono); /* token mono (DIS-02) */
		border: 1px solid var(--doc-filete, var(--color-ink-300));
		padding: 0.1em 0.35em;
		color: var(--doc-tinta-2, var(--color-ink-700));
		white-space: nowrap;
	}
	.chip {
		display: inline-flex;
		background: var(--doc-tinta, var(--color-ink-900));
		padding: 3px;
	}
	.logo-raw {
		display: inline-flex;
		flex: none;
	}
	.logo-img {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
	}
	.logo-img :global(img) {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.logo-raw :global(svg) {
		display: block;
	}
	/* Dentro de .doc-carpeta los logos usan --doc-*; fuera conserva tema. */
	:global(.doc-carpeta) .distintivo {
		border-color: var(--doc-filete);
		color: var(--doc-tinta-2);
	}
	:global(.doc-carpeta) svg {
		print-color-adjust: exact;
		color: var(--doc-tinta);
	}
	@media print {
		svg,
		.distintivo,
		.chip {
			print-color-adjust: exact;
		}
	}
</style>
