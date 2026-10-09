<!-- TYPE: Functional
ROLE: Índice paginado con jerarquía y listas de figuras y tablas tituladas.
RESPONSIBILITY: Listar secciones, figuras y tablas; los números de página los inyecta +page.svelte tras paginar.
MAIN OPERATION: Renderizar entradas con puntos guía y span.doc-pag-num vacío que el JS rellena.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { captionOf, mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = {
		secciones: Seccion[];
	};
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	const figs = $derived([...nums.figuras.entries()]);
	const tabs = $derived([...nums.tablas.entries()]);
	// Propósito: navegación con numeración automática; falla si faltan ids.
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>
	<ol class="doc-indice-secciones">
		{#each secciones as s (s.id)}
			<li>
				<a href="#{s.id}"
					><span class="doc-indice-titulo">{s.numero}. {s.title}</span><span class="doc-puntos"></span
					><span class="doc-pag-num"></span></a
				>
				{#if s.subsecciones}
					<ol>
						{#each s.subsecciones as sub (sub.id)}
							<li>
								<a href="#{sub.id}"
									><span>{sub.numero} {sub.title}</span><span class="doc-puntos"></span
									><span class="doc-pag-num"></span></a
								>
							</li>
						{/each}
					</ol>
				{/if}
			</li>
		{/each}
	</ol>
</nav>
<nav class="doc-indice doc-listas" aria-label="Lista de figuras y tablas">
	<h2>Lista de figuras y tablas</h2>
	<h3>Figuras</h3>
	<ol>
		{#each figs as [fid, fn] (fid)}
			<li>
				<a href="#{fid}"
					><span>Figura {fn} — {captionOf(fid)}</span><span class="doc-puntos"></span
					><span class="doc-pag-num"></span></a
				>
			</li>
		{/each}
	</ol>
	<h3>Tablas</h3>
	<ol>
		{#each tabs as [tid, tn] (tid)}
			<li>
				<a href="#{tid}"
					><span>Tabla {tn} — {captionOf(tid)}</span><span class="doc-puntos"></span
					><span class="doc-pag-num"></span></a
				>
			</li>
		{/each}
	</ol>
</nav>
