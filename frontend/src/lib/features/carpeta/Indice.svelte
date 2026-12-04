<!-- TYPE: Functional
ROLE: Índice del documento en dos columnas (capítulos con secciones y figuras).
RESPONSIBILITY: Listar secciones, subsecciones y figuras; la página se completa al imprimir.
MAIN OPERATION: Emparejar numeración automática con span.doc-pag-num por ancla.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { bloquesEnOrden, mapaDe, type MapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = { secciones: Seccion[]; numeros?: MapaNumeracion };
	let { secciones, numeros = mapaDe(secciones) }: Props = $props();
	const nums = $derived(numeros);
	const capitulos = $derived(
		secciones.flatMap((s) => [
			{ id: s.id, title: s.title, numero: s.numero, tipo: 'capitulo' as const },
			...(s.subsecciones ?? []).map((sub) => ({
				id: sub.id,
				title: sub.title,
				numero: sub.numero,
				tipo: 'subseccion' as const
			}))
		])
	);
	const figuras = $derived.by(() => {
		const leyendas = new Map(
			bloquesEnOrden(secciones)
				.filter((b) => b.tipo === 'figura' || b.tipo === 'captura' || b.tipo === 'hu' || b.tipo === 'formula')
				.map((b) => [b.id, b.leyenda])
		);
		return [...nums.figuras.entries()].map(([id, numero]) => ({
			id,
			numero,
			title: (leyendas.get(id) ?? '').replace(/\.$/, '')
		}));
	});
</script>

<nav class="doc-indice" id="indice" aria-label="Índice">
	<h2>Índice</h2>

	<div class="doc-indice-columnas">
		<section class="doc-indice-bloque">
			<h3>Capítulos y secciones</h3>
			<ul class="doc-indice-lista">
				<li class="doc-indice-cap">
					<a href="#portada">Portada</a>
					<span class="doc-pag-num">1</span>
				</li>
				<li class="doc-indice-cap">
					<a href="#indice">Índice</a>
					<span class="doc-pag-num">2</span>
				</li>
				{#each capitulos as c (c.id)}
					{#if c.tipo === 'capitulo'}
						<li class="doc-indice-cap">
							<span class="doc-indice-num">{c.numero}</span>
							<a href="#{c.id}">{c.title}</a>
							<span class="doc-pag-num" data-pagina={c.id}></span>
						</li>
					{:else}
						<li class="doc-indice-sub">
							<span class="doc-indice-num">{c.numero}</span>
							<a href="#{c.id}">{c.title}</a>
							<span class="doc-pag-num" data-pagina={c.id}></span>
						</li>
					{/if}
				{/each}
			</ul>
		</section>

		<section class="doc-indice-bloque">
			<h3>Figuras</h3>
			<ul class="doc-indice-lista doc-indice-figuras">
				{#each figuras as f (f.id)}
					<li>
						<span class="doc-indice-num">{f.numero}</span>
						<a href="#{f.id}">{f.title}</a>
						<span class="doc-pag-num" data-pagina={f.id}></span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</nav>
