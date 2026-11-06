<!-- TYPE: Functional
ROLE: Lámina A4 apaisada de una sola figura.
RESPONSIBILITY: Imprimir una figura del capítulo con su rótulo a página completa.
MAIN OPERATION: Leer ?figura=id, resolver el bloque y renderizar el SVG.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { FIGURAS } from '$lib/features/carpeta/contenido/figuras';
	import { bloquesEnOrden, mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	const id = $derived(page.url.searchParams.get('figura') ?? '');
	const figura = $derived(
		bloquesEnOrden().find((b) => b.tipo === 'figura' && b.id === id)
	);
	const numero = $derived(figura && figura.tipo === 'figura' ? mapaNumeracion().figuras.get(figura.id) ?? '0' : 0);
	const sinPuntoFinal = (texto: string): string => texto.replace(/\.\s*$/, '');
	const pagina = $derived(Number(page.url.searchParams.get('pagina') ?? '0'));
	const total = $derived(Number(page.url.searchParams.get('total') ?? '0'));
	onMount(() => {
		document.body.dataset['laminaLista'] = 'true';
	});
</script>

<svelte:head>
	<title>Lámina — Posta</title>
</svelte:head>

{#if figura && figura.tipo === 'figura'}
	<div class="lamina" class:lamina-der={figura.id.startsWith('fig-der')}>
		<span class="lamina-pagina">{pagina}</span>
		<span class="lamina-marcas"><img src="/logos/utn-marca.png" alt="UTN" /></span>
		<span class="lamina-posta"><img src="/logos/posta-marca.png" alt="Posta" /></span>
		<p class="lamina-figura-num">Figura {numero}</p>
		<p class="lamina-figura-titulo">{sinPuntoFinal(figura.leyenda)}</p>
		<div class="lamina-dibujo">{@html FIGURAS[figura.svg] ?? ''}</div>
	</div>
{/if}

<style>
	:global(html),
	:global(body) {
		margin: 0;
		padding: 0;
		background: #fff;
		color: #000;
		font-family: 'Times New Roman', 'Liberation Serif', serif;
	}
	@page {
		size: 11in 8.5in;
		margin: 0;
	}
	@page lamina-der {
		size: 8.5in 11in;
		margin: 0;
	}
	:global(main) {
		margin: 0;
		padding: 0;
	}
	.lamina {
		box-sizing: border-box;
		width: 11in;
		height: 8.5in;
		padding: 1.7cm 1.4cm 0.8cm;
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0;
		background: #fff;
		font-size: 12pt;
		line-height: 2;
		color: #000;
	}
	.lamina p,
	.lamina span {
		color: #000 !important;
	}
	.lamina-marcas {
		position: absolute;
		top: 1.27cm;
		left: 2.54cm;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.lamina-marcas img {
		height: 22px;
		width: auto;
		display: block;
	}
	.lamina-posta {
		position: absolute;
		top: 1.27cm;
		left: 50%;
		transform: translateX(-50%);
	}
	.lamina-posta img {
		height: 22px;
		width: auto;
		display: block;
	}
	.lamina-pagina {
		position: absolute;
		top: 1.27cm;
		right: 2.54cm;
		font-size: 12pt;
	}
	.lamina-figura-num {
		margin: 0;
		font-weight: bold;
	}
	.lamina-figura-titulo {
		margin: 0 0 6pt;
		font-style: italic;
	}
	.lamina-dibujo {
		width: 100%;
		flex: 1 1 auto;
		overflow: hidden;
		display: flex;
		justify-content: center;
		align-items: center;
	}
	.lamina.lamina-der {
		page: lamina-der;
		width: 8.5in;
		height: 11in;
		padding: 1.9cm 1.5cm 0.8cm;
	}
	.lamina.lamina-der .lamina-dibujo :global(svg) {
		height: 8.5in !important;
		width: auto !important;
		max-width: 100% !important;
		max-height: 8.5in !important;
	}
	.lamina-dibujo :global(svg) {
		width: 100% !important;
		max-width: 100% !important;
		height: auto !important;
		max-height: 6.5in;
	}
	.lamina-nota {
		margin: 6pt 0 0;
		font-size: 12pt;
		line-height: 2;
		color: #000;
	}
	.lamina p,
	.lamina span {
		color: #000 !important;
	}
</style>
