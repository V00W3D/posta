<!-- TYPE: Functional
ROLE: Índice del documento en dos tablas (capítulos y figuras).
RESPONSIBILITY: Listar secciones y piezas numeradas; la página se completa al imprimir.
MAIN OPERATION: Emparejar numeración automática con span.doc-pag-num por ancla.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { bloquesEnOrden, mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = { secciones: Seccion[] };
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	const capitulos = $derived(secciones.map((s) => ({ id: s.id, numero: s.numero, title: s.title })));
	const figuras = $derived.by(() => {
		const leyendas = new Map(
			bloquesEnOrden()
				.filter((b) => b.tipo === 'figura' || b.tipo === 'cu' || b.tipo === 'captura')
				.map((b) => [b.id, b.leyenda])
		);
		return [...nums.figuras.entries()].map(([id, numero]) => ({
			id,
			numero,
			title: (leyendas.get(id) ?? '').split('. ')[0]
		}));
	});
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>
	<table class="doc-indice-tabla doc-indice-capitulos">
		<colgroup><col class="doc-col-num" /><col class="doc-col-cap" /></colgroup>
		<thead>
			<tr><th scope="col">#</th><th scope="col">Capítulo</th></tr>
		</thead>
		<tbody>
			{#each capitulos as c (c.id)}
				<tr>
					<td class="doc-indice-num">{c.numero}</td>
					<td><a href="#{c.id}">{c.title}</a><span class="doc-indice-pag-inline"> · p. <span class="doc-pag-num" data-pagina={c.id}></span></span></td>
				</tr>
			{/each}
		</tbody>
	</table>

	<table class="doc-indice-tabla doc-indice-figuras">
		<colgroup><col class="doc-col-num" /><col class="doc-col-fig" /></colgroup>
		<thead>
			<tr><th scope="col">#</th><th scope="col">Figura</th></tr>
		</thead>
		<tbody>
			{#each figuras as f (f.id)}
				<tr>
					<td class="doc-indice-num">{f.numero}</td>
					<td><a href="#{f.id}">{f.title}</a><span class="doc-indice-pag-inline"> · p. <span class="doc-pag-num" data-pagina={f.id}></span></span></td>
				</tr>
			{/each}
		</tbody>
	</table>
</nav>
