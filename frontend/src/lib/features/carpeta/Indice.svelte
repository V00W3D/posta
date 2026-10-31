<!-- TYPE: Functional
ROLE: Índice del documento en dos listas (capítulos y figuras).
RESPONSIBILITY: Listar secciones y piezas numeradas; la página se completa al imprimir.
MAIN OPERATION: Emparejar numeración automática con span.doc-pag-num por ancla.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { bloquesEnOrden, mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = { secciones: Seccion[] };
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	const capitulos = $derived(secciones.map((s) => ({ id: s.id, title: s.title })));
	const figuras = $derived.by(() => {
		const leyendas = new Map(
			bloquesEnOrden()
				.filter((b) => b.tipo === 'figura' || b.tipo === 'captura' || b.tipo === 'hu')
				.map((b) => [b.id, b.leyenda])
		);
		return [...nums.figuras.entries()].map(([id, numero]) => ({
			id,
			numero,
			title: (leyendas.get(id) ?? '').replace(/\.$/, '')
		}));
	});
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>

	<section class="doc-indice-bloque">
		<h3>Capítulos</h3>
		<ul class="doc-indice-lista">
			{#each capitulos as c (c.id)}
				<li>
					<a href="#{c.id}">{c.title}</a>
					<span class="doc-indice-puntos" aria-hidden="true"></span>
					<span class="doc-pag-num" data-pagina={c.id}></span>
				</li>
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
					<span class="doc-indice-puntos" aria-hidden="true"></span>
					<span class="doc-pag-num" data-pagina={f.id}></span>
				</li>
			{/each}
		</ul>
	</section>
</nav>
