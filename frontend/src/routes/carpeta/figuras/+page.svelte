<!-- TYPE: Functional
ROLE: Láminas horizontales — una figura por página, para unir al manual técnico.
RESPONSIBILITY: Imprimir cada figura del documento en una hoja A4 apaisada con su epígrafe.
MAIN OPERATION: Recolecta las figuras en orden y las pagina con @page landscape.
-->
<script lang="ts">
	import { FIGURAS } from '$lib/features/carpeta/contenido/figuras';
	import { bloquesEnOrden } from '$lib/features/carpeta/contenido/numeracion';
	import { onMount } from 'svelte';

	const figuras = bloquesEnOrden().filter(
		(b): b is Extract<typeof b, { tipo: 'figura' }> => b.tipo === 'figura'
	);
	let numero = (id: string): number => figuras.findIndex((f) => f.id === id) + 1;

	onMount(() => {
		document.body.dataset.figurasListas = 'true';
	});
</script>

<svelte:head>
	<title>Figuras — Posta</title>
	<style>
		@page {
			size: A4 landscape;
			margin: 16mm 18mm;
		}
	</style>
</svelte:head>

<div class="pliegos">
	{#each figuras as f (f.id)}
		<section class="pliego" data-figura={f.id}>
			<div class="lamina">
				{@html FIGURAS[f.svg] ?? ''}
			</div>
			<p class="epigrafe">
				<span class="rotulo">Figura {numero(f.id)}.</span>
				{f.leyenda}
				{#if f.fuente}<span class="fuente">Fuente: {f.fuente}</span>{/if}
			</p>
		</section>
	{/each}
</div>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		padding: 0;
		background: #fff;
		color: #1a1640;
		font-family: var(--font-body, 'Figtree'), system-ui, sans-serif;
	}
	.pliegos {
		display: block;
	}
	.pliego {
		height: 178mm;
		padding-top: 4mm;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 6mm;
		break-after: page;
		break-inside: avoid;
	}
	.pliego:last-child,
	.pliego:last-of-type {
		break-after: auto;
	}
	.lamina {
		width: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
	}
	.lamina :global(svg) {
		width: 100% !important;
		height: auto !important;
		max-width: 100%;
		max-height: 160mm;
	}
	.epigrafe {
		margin: 0;
		font-size: 10pt;
		line-height: 1.4;
		text-align: center;
		max-width: 230mm;
	}
	.rotulo {
		font-weight: 700;
		color: #4b3be0;
	}
	.fuente {
		display: block;
		font-size: 8pt;
		color: #6b6480;
	}
</style>
