<!-- TYPE: Functional
ROLE: Sección del documento con bloques, métricas y tecnologías.
RESPONSIBILITY: Renderizar una sección en página nueva con numeración automática.
MAIN OPERATION: Renderizar bloques tipados (tabla/figura con número, ref, nota, etc.).
-->
<script lang="ts">
	import type { Bloque, Celda, Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { FIGURAS } from '$lib/features/carpeta/contenido/figuras';
	import { METRICAS_SISTEMA } from '$lib/features/carpeta/contenido/metricas';
	import { TECNOLOGIAS } from '$lib/features/carpeta/contenido/tecnologias';
	import {
		mapaNumeracion,
		resolverTexto,
		labelTabla,
		labelFigura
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
	// Una celda es numérica solo si es un valor corto (cifra, %, horas); un texto que
	// empieza con dígito ("158 endpoints en…") no debe forzarse a la derecha ni sin cortes.
	const isShortNumber = (v: unknown): boolean =>
		typeof v === 'string' && v.length <= 14 && /^[+\-−]?\d[\d.,]*\s*(%|h|hs|pts|USD|\$)?$/.test(v.trim());
	const cellText = (cell: Celda): string =>
		typeof cell === 'string' ? cell : cell['texto'];
	// Una columna es numérica si la mayoría de sus celdas lo son: así encabezado y celdas
	// quedan alineados juntos ("0", "27" y "en verde" van todos a la derecha).
	const isNumericColumn = (rows: Celda[][], ci: number): boolean => {
		const vals = rows.map((r) => r[ci]).filter((v) => v !== undefined);
		const nums = vals.filter((v) => isShortNumber(cellText(v))).length;
		return vals.length > 0 && nums / vals.length >= 0.6;
	};
	// Una palabra corta sin espacios nunca se parte con guion ("Cum-plido"); solo texto largo justifica corte.
	const isFixed = (v: unknown): boolean =>
		typeof v === 'string' && /^[^\s]{1,10}$/.test(v.trim());
	// Propósito: compone cada bloque en clases doc-* con numeración automática; falla si tipo desconocido.
	// Seguridad {@html}: FIGURAS es lista cerrada de SVGs del pipeline (ver figuras.ts);
	// figuraSegura() + test fallan si entra <script u on*.
</script>

{#snippet bloques(bloques: Bloque[])}
	{#each bloques as bloque, i (i)}
		{#if bloque.tipo === 'parrafo'}<p lang="es">{resolverTexto(bloque.texto)}</p>
		{:else if bloque.tipo === 'lista'}<ul class:doc-marcas={bloque.items.every((it) => /^\d+\.\s/.test(it))}>
				{#each bloque.items as item, ii (ii)}<li lang="es">{resolverTexto(item)}</li>{/each}
			</ul>
		{:else if bloque.tipo === 'subtitulo'}<h4>{resolverTexto(bloque.texto)}</h4>
		{:else if bloque.tipo === 'tabla'}
			{@const wide = bloque.orientation === 'landscape'}
			{@const twin = (bloque.columns ?? 1) === 2}
			{@const half = Math.ceil(bloque.rows.length / 2)}
			{@const halves = twin ? [bloque.rows.slice(0, half), bloque.rows.slice(half)] : [bloque.rows]}
			<div class="doc-tabla" id={bloque.id} class:doc-apaisada={wide} class:doc-columnas={twin}>
				{#each halves as halfRows, mi (mi)}<table lang="es" class:doc-densa={bloque.cabeza.length >= 5}>
				{#if mi === 0}<caption class="doc-tabla-leyenda"><span class="doc-rotulo">Tabla {numTabla(bloque.id)}.</span> {bloque.leyenda} <span class="doc-fuente">Fuente: {bloque.fuente ?? 'elaboración propia'}</span></caption>{/if}
				{#if bloque.cabeza.length}<colgroup
						>{#each bloque.cabeza as _, j (j)}<col />{/each}</colgroup
					>{/if}
				<thead
					><tr
						>{#each bloque.cabeza as col, ci (ci)}<th
								scope="col"
								data-align={isNumericColumn(bloque.rows, ci) ? 'num' : 'text'}
								data-fijo={isFixed(col) || undefined}
								>{col}</th
							>{/each}</tr
					></thead
				>
				<tbody
					>{#each halfRows as halfRow, fi (fi)}<tr
							>{#each halfRow as celda, ci2 (ci2)}<td
									data-align={isNumericColumn(bloque.rows, ci2) ? 'num' : 'text'}
									data-fijo={isFixed(cellText(celda)) || undefined}
									>{#if typeof celda === 'string'}{celda}{:else}{#if celda.icono}<TechIcon
												icono={celda.icono}
												name={celda.texto}
												size={16}
											/>
										{/if}{celda.texto}{/if}</td
								>{/each}</tr
						>{/each}</tbody
				>
			</table>{/each}
			</div>
		{:else if bloque.tipo === 'figura'}<div class:doc-apaisada={bloque.orientation === 'landscape'}>
				<figure id={bloque.id} aria-labelledby="cap-{bloque.id}">
					{@html FIGURAS[bloque.svg] ?? ''}
					<figcaption id="cap-{bloque.id}">
						<span class="doc-rotulo">Figura {numFigura(bloque.id)}.</span> {bloque.leyenda}
							<span class="doc-fuente">Fuente: {bloque.fuente ?? 'elaboración propia'}</span>
					</figcaption>
				</figure>
			</div>
		{:else if bloque.tipo === 'captura'}<figure class="doc-captura" id={bloque.id} aria-labelledby="cap-{bloque.id}">
				<img
					src={bloque.src}
					alt={bloque.leyenda}
					width="1440"
					height="900"
					loading="lazy"
					decoding="async"
				/>
				<figcaption id="cap-{bloque.id}">
					<span class="doc-rotulo">Figura {numFigura(bloque.id)}.</span> {bloque.leyenda}
						<span class="doc-fuente">Fuente: {bloque.fuente ?? 'captura de la aplicación'}</span>
				</figcaption>
			</figure>
		{:else if bloque.tipo === 'ficha-tec'}
			<div class="doc-fichas" id={bloque.id}>
				<p class="doc-fichas-leyenda"><span class="doc-rotulo">Tabla {numTabla(bloque.id)}.</span> {bloque.leyenda}</p>
				{#each bloque.fichas as f (f.nombre)}<article class="doc-ficha">
						<div class="doc-ficha-logo"><TechIcon icono={f.icono} name={f.nombre} size={30} /></div>
						<div class="doc-ficha-cuerpo">
							<p class="doc-ficha-nombre">{f.nombre}</p>
							<dl class="doc-ficha-filas">
								<div><dt>Creador</dt><dd>{f.autor}</dd></div>
								<div><dt>Sitio oficial</dt><dd>{f.url}</dd></div>
								<div><dt>Licencia</dt><dd>{f.licencia}</dd></div>
								<div><dt>Versión</dt><dd>{f.version}</dd></div>
								<div><dt>Referencia</dt><dd lang="es">{f.reference}</dd></div>
								<div><dt>Rol</dt><dd lang="es">{f.rol}</dd></div>
							</dl>
						</div>
					</article>{/each}
			</div>
		{:else if bloque.tipo === 'tarjetas'}
			<div class="doc-tarjetas" id={bloque.id}>
				<p class="doc-tarjetas-leyenda">{bloque.leyenda}</p>
				{#each bloque.grupos as grupo, gi (gi)}
					<p class="doc-tarjetas-columna">{grupo.titulo}</p>
					{#each grupo.tarjetas as t, ti (ti)}
						<article class="doc-tarjeta" data-prioridad={t.prioridad}>
							<p class="doc-tarjeta-cabeza"><span class="doc-tarjeta-id">{t.id}</span><span class="doc-tarjeta-titulo" lang="es">{t.titulo}</span></p>
							{#if t.casos}<p class="doc-tarjeta-casos" lang="es">{t.casos.join(' · ')}</p>{/if}
							<p class="doc-tarjeta-pie">{t.historia} · {t.linea} · {t.estado}</p>
						</article>
					{/each}
				{/each}
			</div>
		{:else if bloque.tipo === 'registro'}
			<div class="doc-registro" id={bloque.id}>
				<p class="doc-registro-leyenda">{bloque.leyenda}</p>
				{#each bloque.grupos as grupo, gi (gi)}
					<p class="doc-registro-grupo" lang="es">{grupo.titulo}</p>
					{#each grupo.lineas as linea, li (li)}<p class="doc-registro-linea">{linea}</p>{/each}
				{/each}
			</div>
		{:else if bloque.tipo === 'ref'}
			{@const isTabla = numeros.tablas.has(bloque.destino)}
			{@const label = isTabla ? labelTabla(bloque.destino) : labelFigura(bloque.destino)}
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
		<h2><span class="doc-num">{seccion.numero}</span> {seccion.title}</h2>
	</div>
	{@render bloques(seccion.bloques)}
	{#if seccion.id === 'resultados'}
		<div class="doc-metricas">
			{#each metricas as [k, v], mi (mi)}<div class="doc-metrica">
					<strong>{v.valor}{v.unidad ?? ''}</strong><span>{v.etiqueta}</span>
				</div>{/each}
		</div>
	{/if}
	{#if seccion.id === 'recursos'}
		<div class="doc-tecgrid">
			{#each TECNOLOGIAS as t, ti (ti)}<div class="doc-tec">
					<TechIcon icono={t.icono} name={t.nombre} size={16} /><span
						><strong>{t.nombre}</strong>
						<span class="doc-chip">{t.estado === 'en-uso' ? t.version : t.estado}</span><br
						/>{t.rol}</span
					>
				</div>{/each}
		</div>
	{/if}
	{#if seccion.subsecciones}
		{#each seccion.subsecciones as sub, si (si)}
			<section id={sub.id}>
				<h3><span class="doc-num">{sub.numero}</span> {sub.title}</h3>
				{@render bloques(sub.bloques)}
			</section>
		{/each}
	{/if}
</section>
