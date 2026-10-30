<!-- TYPE: Functional
ROLE: Índice paginado en tabla de dos paneles (capítulos | figuras).
RESPONSIBILITY: Listar secciones con subsecciones y piezas numeradas; los números
de página los inyecta +page.svelte tras paginar (anchors + span.doc-pag-num).
MAIN OPERATION: Emparejar lados por índice; tabla plana que Paged.js fragmenta por row.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = {
		secciones: Seccion[];
	};
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	type RowLeft = { id: string; text: string; sub: boolean };
	type RowRight = { id: string; text: string } | null;
	const left: RowLeft[] = $derived(
		secciones.map((s) => ({ id: s.id, text: `${s.numero}. ${s.title}`, sub: false }))
	);
	const right: RowRight[] = $derived(
		[...nums.figuras.entries()].map(([fid, fn]) => ({ id: fid, text: `Figura ${fn}` }))
	);
	const rowCount: number = $derived(Math.max(left.length, right.length));
	// Propósito: navegación con numeración automática; falla si faltan ids.
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>
	<table class="doc-indice-tabla">
		<thead>
			<tr>
				<th colspan="3" scope="colgroup">Capítulos</th>
				<th colspan="3" scope="colgroup">Figuras</th>
			</tr>
			<tr>
				<th scope="col">#</th>
				<th scope="col">Capítulo</th>
				<th scope="col">Pág.</th>
				<th scope="col">#</th>
				<th scope="col">Figura</th>
				<th scope="col">Pág.</th>
			</tr>
		</thead>
		<tbody>
			{#each Array(rowCount) as _, i (i)}
				{@const a = left[i]}
				{@const b = right[i]}
				<tr>
					{#if a}
						<td class="doc-indice-num" class:sub={a.sub}>{a.text.split(' ')[0]}</td>
						<td class:sub={a.sub}
							><a href="#{a.id}"
								><span>{a.text.slice(a.text.indexOf(' ') + 1)}</span
								></a
							></td
						>
						<td class="doc-indice-pag"><span class="doc-pag-num"></span></td>
					{:else}
						<td></td><td></td><td></td>
					{/if}
					{#if b}
						<td class="doc-indice-num">{b.text.split(' ')[1]}</td>
						<td
							><a href="#{b.id}"
								><span>Figura</span
								></a
							></td
						>
						<td class="doc-indice-pag"><span class="doc-pag-num"></span></td>
					{:else}
						<td></td><td></td><td></td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</nav>

