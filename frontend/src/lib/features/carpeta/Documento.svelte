<!-- TYPE: Functional
ROLE: Documento A4 imprimible (manual técnico o manual de usuario).
RESPONSIBILITY: Componer portada, índice, secciones y búsqueda local; imprimir con CSS de página.
MAIN OPERATION: Renderiza el flujo completo y deja lista la bandera para imprimir.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import type { Seccion as SeccionDatos, Portada as PortadaDatos } from '$lib/features/carpeta/contenido/tipos';
	import '$lib/features/carpeta/documento.css';
	import Portada from '$lib/features/carpeta/Portada.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import Indice from '$lib/features/carpeta/Indice.svelte';
	import Seccion from '$lib/features/carpeta/Seccion.svelte';
	import { mapaDe } from '$lib/features/carpeta/contenido/numeracion';

	type Props = {
		/** Secciones a imprimir, en orden. */
		secciones: SeccionDatos[];
		/** Datos de portada. */
		portada: PortadaDatos;
		/** Texto del pie de página. */
		pieTexto: string;
		/** Título de la pestaña. */
		titulo: string;
	};
	let { secciones, portada, pieTexto, titulo }: Props = $props();
	let busqueda = $state('');
	const numeros = $derived(mapaDe(secciones));
	// Índice local barato: se deriva del mismo contenido fuente; solo enlaza a las
	// anclas de sección, no filtra el documento.
	let resultados = $derived.by(() => {
		const q = busqueda.trim().toLowerCase();
		if (q.length < 2) return [];
		return secciones
			.filter((s) => JSON.stringify(s).toLowerCase().includes(q))
			.map((s) => ({ id: s.id, numero: s.numero, title: s.title }));
	});

	/** Lee el mapa de páginas del parámetro; null si no es un objeto JSON. */
	const parsearMapa = (param: string): Record<string, number> | null => {
		const dato: unknown = JSON.parse(atob(param));
		return dato && typeof dato === 'object' ? (dato as Record<string, number>) : null;
	};

	/** Números de página del índice, medidos en una pasada previa (`?paginas=`). */
	const rellenarIndice = (): void => {
		const param = new URLSearchParams(window.location.search).get('paginas');
		if (!param) return;
		const mapa = parsearMapa(param);
		if (!mapa) return;
		for (const slot of Array.from(document.querySelectorAll<HTMLElement>('.doc-pag-num'))) {
			const id = slot.dataset['pagina'];
			const valor = id ? mapa[id] : undefined;
			if (valor) slot.textContent = String(valor);
		}
	};

	onMount(() => {
		if (!browser) return;
		rellenarIndice();
		document.body.dataset.carpetaLista = 'true';
	});
</script>

<svelte:head>
	<title>{titulo}</title>
</svelte:head>

<div class="doc-carpeta" data-pie={pieTexto}>
	<div class="doc-barra no-print">
		<a href="/inicio"><Icon name="ArrowLeft" /> Volver al feed</a>
		<label class="doc-buscar"
			>Buscar en la carpeta
			<input
				type="search"
				bind:value={busqueda}
				placeholder="Ej. metodología, Hono, presupuesto"
				aria-label="Buscar en la carpeta"
			/>
		</label>
		<span>
			<a class="doc-boton" href="/carpeta" aria-label="Ver la carpeta del proyecto">Ver PDF</a>
			<button type="button" onclick={() => window.print()}>Imprimir</button>
		</span>
	</div>
	{#if busqueda.trim().length >= 2}
		<div class="doc-resultados no-print" role="status">
			{#if resultados.length === 0}
				<p>Sin coincidencias para «{busqueda.trim()}».</p>
			{:else}
				<p>
					{resultados.length}
					{resultados.length === 1 ? 'sección' : 'secciones'} con «{busqueda.trim()}»:
				</p>
				<ul>
					{#each resultados as r (r.id)}
						<li><a href="#{r.id}">{r.numero} — {r.title}</a></li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}

	<div class="doc-flujo">
		<Portada portada={portada} />
		<Indice {secciones} {numeros} />
		{#each secciones as seccion (seccion.id)}
			<Seccion {seccion} {numeros} />
		{/each}
	</div>
</div>

<style>
	.doc-barra span {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.doc-buscar {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		font-size: 9pt;
		font-weight: 600;
	}
	.doc-buscar input {
		font: inherit;
		font-weight: 400;
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--doc-filete, #c9c4b8);
		width: 16rem;
		max-width: 100%;
		min-width: 0;
	}
	.doc-resultados {
		font-size: 9.5pt;
		padding: 0.5rem 0;
	}
	.doc-boton {
		display: inline-block;
		background: var(--doc-acento, #4b3be0);
		color: #fff;
		padding: 0.5rem 1rem;
		text-decoration: none;
		font-size: 9pt;
		font-weight: 600;
	}
	.doc-barra button {
		cursor: pointer;
		background: #fff;
		color: var(--doc-tinta, #17171a);
		border: 1px solid var(--doc-filete, #c9c4b8);
		padding: 0.5rem 1rem;
		font-size: 9pt;
		font-weight: 600;
	}
	@media print {
		.no-print {
			display: none !important;
		}
	}
</style>
