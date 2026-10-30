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
	const numero = $derived(figura && figura.tipo === 'figura' ? mapaNumeracion().figuras.get(figura.id) ?? 0 : 0);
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
	<div class="lamina">
		<div class="lamina-dibujo">{@html FIGURAS[figura.svg] ?? ''}</div>
		<p class="lamina-pie">
			<span class="rotulo">Figura {numero}.</span>
			{figura.leyenda}
			<span class="fuente">Fuente: {figura.fuente ?? 'elaboración propia'}</span>
		</p>
		{#if pagina && total}
			<p class="lamina-numero"><span>Posta — Manual técnico</span><span>Página {pagina} de {total}</span></p>
		{/if}
	</div>
{/if}

<style>
	:global(html),
	:global(body) {
		margin: 0;
		padding: 0;
		background: #fff;
		color: #1b1459;
		font-family: 'Figtree', system-ui, sans-serif;
	}
	@page {
		size: A4 landscape;
		margin: 0;
	}
	:global(main) {
		margin: 0;
		padding: 0;
	}
	.lamina {
		box-sizing: border-box;
		width: 297mm;
		height: 210mm;
		overflow: hidden;
		padding: 12mm 14mm 10mm;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 5mm;
		position: relative;
		background: #fff;
	}
	.lamina-dibujo {
		width: 100%;
		overflow: hidden;
		display: flex;
		justify-content: center;
		align-items: center;
	}
	.lamina-dibujo :global(svg) {
		width: 112% !important;
		max-width: 112% !important;
		height: auto !important;
		max-height: 150mm;
	}
	.lamina-numero {
		position: absolute;
		left: 14mm;
		right: 14mm;
		bottom: 4mm;
		margin: 0;
		display: flex;
		justify-content: space-between;
		font-size: 7.5pt;
		color: #6b6480;
	}
	.lamina-pie {
		position: relative;
		z-index: 2;
		margin: 0;
		padding-top: 2mm;
		background: #fff;
		color: #1b1459;
		text-align: center;
		font-size: 10pt;
		line-height: 1.45;
	}
	.rotulo {
		font-weight: 700;
		color: #4b3be0;
	}
	.fuente {
		display: block;
		font-size: 8pt;
		color: #5b50a8;
	}
</style>
