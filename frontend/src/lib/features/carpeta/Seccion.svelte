<!-- TYPE: Functional
ROLE: Sección del documento con bloques, métricas y tecnologías.
RESPONSIBILITY: Renderizar una sección en página nueva con numeración automática.
MAIN OPERATION: Renderizar bloques tipados (tabla/figura con número, ref, nota, etc.).
-->
<script lang="ts">
	import type { Bloque, Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { FIGURAS } from '$lib/features/carpeta/contenido/figuras';
	import { METRICAS_SISTEMA } from '$lib/features/carpeta/contenido/metricas';
	import { TECNOLOGIAS } from '$lib/features/carpeta/contenido/tecnologias';
	import {
		mapaNumeracion,
		resolverTexto,
		etiquetaTabla,
		etiquetaFigura
	} from '$lib/features/carpeta/contenido/numeracion';
	import TechIcon from '$lib/features/carpeta/TechIcon.svelte';
	type Props = {
		seccion: Seccion;
	};
	let { seccion }: Props = $props();
	const metricas = $derived(Object.entries(METRICAS_SISTEMA));
	const numeros = $derived(mapaNumeracion());
	const numTabla = (id: string): number => {
		return numeros.tablas.get(id) ?? 0;
	}
	const numFigura = (id: string): number => {
		return numeros.figuras.get(id) ?? 0;
	}
	// Propósito: compone cada bloque en clases doc-* con numeración automática; falla si tipo desconocido.
	// Seguridad {@html}: FIGURAS es lista cerrada de SVGs del pipeline (ver figuras.ts);
	// figuraSegura() + test fallan si entra <script u on*.
</script>

{#snippet bloques(bloques: Bloque[])}
	{#each bloques as bloque, i (i)}
		{#if bloque.tipo === 'parrafo'}<p lang="es">{resolverTexto(bloque.texto)}</p>
		{:else if bloque.tipo === 'lista'}<ul>
				{#each bloque.items as item, ii (ii)}<li lang="es">{resolverTexto(item)}</li>{/each}
			</ul>
		{:else if bloque.tipo === 'subtitulo'}<h4>{resolverTexto(bloque.texto)}</h4>
		{:else if bloque.tipo === 'tabla'}
			<table>
				<caption>Tabla {numTabla(bloque.id)} — {bloque.leyenda}</caption>
				{#if bloque.cabeza.length}<colgroup
						>{#each bloque.cabeza as _, j (j)}<col />{/each}</colgroup
					>{/if}
				<thead
					><tr
						>{#each bloque.cabeza as col, ci (ci)}<th
								scope="col"
								data-align={/^\d/.test(String(bloque.filas[0]?.[ci] ?? '')) ? 'num' : 'text'}
								>{col}</th
							>{/each}</tr
					></thead
				>
				<tbody
					>{#each bloque.filas as fila, fi (fi)}<tr
							>{#each fila as celda, ci2 (ci2)}<td
									data-align={typeof celda === 'string' && /^\d/.test(celda) ? 'num' : 'text'}
									>{#if typeof celda === 'string'}{celda}{:else}{#if celda.icono}<TechIcon
												icono={celda.icono}
												nombre={celda.texto}
												size={16}
											/>
										{/if}{celda.texto}{/if}</td
								>{/each}</tr
						>{/each}</tbody
				>
			</table>
		{:else if bloque.tipo === 'figura'}<figure aria-labelledby="cap-{bloque.id}">
				{@html FIGURAS[bloque.svg] ?? ''}
				<figcaption id="cap-{bloque.id}">
					Figura {numFigura(bloque.id)} — {bloque.leyenda}{#if bloque.fuente}
						<span class="doc-fuente">Fuente: {bloque.fuente}</span>{/if}
				</figcaption>
			</figure>
		{:else if bloque.tipo === 'captura'}<figure aria-labelledby="cap-{bloque.id}">
				<img
					src={bloque.src}
					alt={bloque.leyenda}
					width="1440"
					height="900"
					loading="lazy"
					decoding="async"
					style="width:100%;height:auto;border:1px solid var(--doc-filete);display:block"
				/>
				<figcaption id="cap-{bloque.id}">
					Figura {numFigura(bloque.id)} — {bloque.leyenda}{#if bloque.fuente}
						<span class="doc-fuente">Fuente: {bloque.fuente}</span>{/if}
				</figcaption>
			</figure>
		{:else if bloque.tipo === 'ref'}
			{@const isTabla = numeros.tablas.has(bloque.destino)}
			{@const label = isTabla ? etiquetaTabla(bloque.destino) : etiquetaFigura(bloque.destino)}
			<a href="#{bloque.destino}">{label}</a>
		{:else if bloque.tipo === 'codigo'}<pre><code data-lenguaje={bloque.lenguaje}
					>{bloque.texto}</code
				></pre>
		{:else if bloque.tipo === 'nota'}<aside class="doc-nota" lang="es">
				{resolverTexto(bloque.texto)}
			</aside>
		{:else if bloque.tipo === 'cita'}<blockquote lang="es">
				{resolverTexto(bloque.texto)}<cite>— {bloque.fuente}</cite>
			</blockquote>
		{/if}
	{/each}
{/snippet}

<section id={seccion.id} class="doc-seccion">
	<div class="doc-apertura">
		<p class="doc-kicker" aria-hidden="true">{seccion.numero}</p>
		<h2><span class="doc-num">{seccion.numero}</span> {seccion.titulo}</h2>
	</div>
	{@render bloques(seccion.bloques)}
	{#if seccion.id === 'resultados'}
		<div class="doc-metricas">
			{#each metricas as [k, v], mi (mi)}<div class="doc-metrica">
					<b>{v.valor}{v.unidad ?? ''}</b><span>{v.etiqueta}</span>
				</div>{/each}
		</div>
	{/if}
	{#if seccion.id === 'recursos'}
		<div class="doc-tecgrid">
			{#each TECNOLOGIAS as t, ti (ti)}<div class="doc-tec">
					<TechIcon icono={t.icono} nombre={t.nombre} size={16} /><span
						><b>{t.nombre}</b>
						<span class="doc-chip">{t.estado === 'en-uso' ? t.version : t.estado}</span><br
						/>{t.rol}</span
					>
				</div>{/each}
		</div>
	{/if}
	{#if seccion.subsecciones}
		{#each seccion.subsecciones as sub, si (si)}
			<section id={sub.id}>
				<h3>{sub.numero} {sub.titulo}</h3>
				{@render bloques(sub.bloques)}
			</section>
		{/each}
	{/if}
</section>
