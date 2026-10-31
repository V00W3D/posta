<!-- TYPE: Functional
ROLE: Sección del documento con bloques, métricas y tecnologías.
RESPONSIBILITY: Renderizar una sección en página nueva con numeración automática.
MAIN OPERATION: Renderizar bloques tipados (tabla/figura con número, ref, nota, etc.).
-->
<script lang="ts">
	import { page } from '$app/state';
	import type { Bloque, Celda, Seccion } from '$lib/features/carpeta/contenido/tipos';
	import type { Historia } from '$lib/features/carpeta/contenido/historias';
	import { METRICAS_SISTEMA } from '$lib/features/carpeta/contenido/metricas';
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
	const medir = $derived(!page.url.searchParams.has('paginas'));
	const metricas = $derived(Object.entries(METRICAS_SISTEMA));
	const groupOf = <T,>(items: T[], n: number): T[][] => {
		const out: T[][] = [];
		for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
		return out;
	};
	// Agrupa por módulo conservando el orden de aparición.
	const porModulo = (historias: Historia[]): [string, Historia[]][] => {
		const mapa = new Map<string, Historia[]>();
		for (const h of historias) {
			const lista = mapa.get(h.modulo) ?? [];
			lista.push(h);
			mapa.set(h.modulo, lista);
		}
		return [...mapa.entries()];
	};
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

{#snippet bloques(bloques: Bloque[], nivel: 2 | 3)}
	{#each bloques as bloque, i (i)}
		{#if bloque.tipo === 'parrafo'}<p lang="es">{resolverTexto(bloque.texto)}</p>
		{:else if bloque.tipo === 'lista'}<ul class:doc-marcas={bloque.items.every((it) => /^\d+\.\s/.test(it))}>
				{#each bloque.items as item, ii (ii)}<li lang="es">{resolverTexto(item)}</li>{/each}
			</ul>
		{:else if bloque.tipo === 'subtitulo'}{#if nivel === 2}<h3>{resolverTexto(bloque.texto)}</h3>{:else}<h4>{resolverTexto(bloque.texto)}</h4>{/if}
		{:else if bloque.tipo === 'tabla'}
			{@const wide = bloque.orientation === 'landscape'}
			{@const twin = (bloque.columns ?? 1) === 2}
			{@const half = Math.ceil(bloque.rows.length / 2)}
			{@const halves = twin ? [bloque.rows.slice(0, half), bloque.rows.slice(half)] : [bloque.rows]}
			<div class="doc-tabla" id={bloque.id} class:doc-apaisada={wide} class:doc-columnas={twin}>
				{#each halves as halfRows, mi (mi)}<table lang="es" class:doc-densa={bloque.cabeza.length >= 5}>
				{#if mi === 0}<caption class="doc-tabla-leyenda"><span class="doc-rotulo">Tabla {numTabla(bloque.id)} —&nbsp;</span><span class="doc-tabla-titulo">{bloque.leyenda}</span></caption>{/if}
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
									>{cellText(celda)}</td
								>{/each}</tr
						>{/each}</tbody
				>
			</table>{/each}
				{#if bloque.nota}<p class="doc-tabla-nota">{resolverTexto(bloque.nota)}</p>{/if}
			</div>
		{:else if bloque.tipo === 'figura'}
			<div class="doc-lamina" data-placa={bloque.id}>
				<figure id={bloque.id} aria-labelledby="cap-{bloque.id}">
					<figcaption id="cap-{bloque.id}">
						<span class="doc-rotulo">Figura {numFigura(bloque.id)} —&nbsp;</span>
						<span class="doc-figura-titulo">{bloque.leyenda}</span>
					</figcaption>
					<span class="doc-marca-lamina">LAMINA:{bloque.id}</span>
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
					<span class="doc-rotulo">Figura {numFigura(bloque.id)} —&nbsp;</span>{bloque.leyenda}
				</figcaption>
			</figure>
		{:else if bloque.tipo === 'ficha-tec'}
			<div class="doc-fichas" id={bloque.id}>
				{#each bloque.fichas as f (f.nombre)}<article class="doc-ficha">
						<div class="doc-ficha-logo"><TechIcon icono={f.icono} name={f.nombre} size={28} /></div>
						<p class="doc-ficha-nombre">{f.nombre} <span class="doc-ficha-ver">{f.version}</span> · <span class="doc-ficha-meta">{f.autor} · {f.licencia}</span></p>
						<p class="doc-ficha-rol" lang="es"><strong>Rol:</strong> {f.rol}</p>
						<p class="doc-ficha-referencia" lang="es"><strong>Referencia:</strong> {f.reference}</p>
					</article>{/each}
			</div>
		{:else if bloque.tipo === 'formula'}
			<figure class="doc-formula" id={bloque.id}>
				<figcaption class="doc-formula-cabecera"><strong>Figura {numFigura(bloque.id)} —</strong> <em>{bloque.leyenda}</em></figcaption>
				<div class="doc-formula-cuerpo">{@html bloque.html}</div>
			</figure>
		{:else if bloque.tipo === 'ficha-ref'}
			<div class="doc-fichas" id={bloque.id}>
				{#each bloque.fichas as f (f.nombre)}<article class="doc-ficha">
						<div class="doc-ficha-logo"><TechIcon icono={f.icono} name={f.nombre} size={28} /></div>
						<p class="doc-ficha-nombre">{f.nombre}</p>
						<p class="doc-ficha-rol" lang="es"><strong>Rol:</strong> {f.rol}</p>
						<p class="doc-ficha-referencia" lang="es">{f.reference}</p>
					</article>{/each}
			</div>
		{:else if bloque.tipo === 'hu'}
			<figure class="doc-hu-figura" id={bloque.id}>
				<figcaption class="doc-hu-cabecera">
					<span class="doc-rotulo">Figura {numFigura(bloque.id)} —&nbsp;</span>
					<span class="doc-figura-titulo">{bloque.leyenda}</span>
				</figcaption>
				<div class="doc-hus">
					{#each bloque.historias as h (h.id)}
						<article class="doc-hu" data-prioridad={h.prioridad}>
							<p class="doc-hu-cabeza">
								<span class="doc-hu-id">{h.id}</span>
								<span class="doc-hu-meta">{h.prioridad} · {h.horas} h · PP: {h.pp} · FP: {h.fp} · {h.estado}</span>
							</p>
							<h4 class="doc-hu-titulo">{h.titulo}</h4>
							<p class="doc-hu-actor"><strong>Actor:</strong> {h.actor}</p>
							<p class="doc-hu-objetivo">{h.objetivo}</p>
							<ul class="doc-hu-criterios" lang="es">
								{#each h.criterios as c, ci (ci)}<li>{c}</li>{/each}
							</ul>
							<div class="doc-hu-lentes">
								<div class="doc-hu-lente"><h5>Interfaz</h5><ul>{#each h.interfaz as x, xi (xi)}<li lang="es">{x}</li>{/each}</ul></div>
								<div class="doc-hu-lente"><h5>Servicio</h5><ul>{#each h.servicio as x, xi (xi)}<li lang="es">{x}</li>{/each}</ul></div>
								<div class="doc-hu-lente"><h5>Datos</h5><ul>{#each h.datos as x, xi (xi)}<li lang="es">{x}</li>{/each}</ul></div>
							</div>
							<div class="doc-hu-reglas"><h5>Reglas y bordes</h5><ul>{#each h.reglas as x, xi (xi)}<li lang="es">{x}</li>{/each}</ul></div>
						</article>
					{/each}
				</div>
			</figure>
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
		{:else if bloque.tipo === 'keywords'}<p class="doc-keywords"><em>Palabras clave:</em> {bloque.items.join(', ')}.</p>
		{:else if bloque.tipo === 'definiciones'}
			<ul class="doc-definiciones">
				{#each bloque.items as d (d.label)}<li><strong>{d.label}:</strong> {d.text}</li>{/each}
			</ul>
		{:else if bloque.tipo === 'apendice'}
			<h3 class="doc-apendice">{bloque.label}</h3>
			<p class="doc-apendice-titulo">{bloque.titulo}</p>
		{:else if bloque.tipo === 'nota'}<aside class="doc-nota" lang="es">
				{resolverTexto(bloque.texto)}
			</aside>
		{:else if bloque.tipo === 'referencias'}
			<ol class="doc-referencias" lang="es">
				{#each bloque.items as item, i (i)}<li>{item}</li>{/each}
			</ol>
		{:else if bloque.tipo === 'cita'}<blockquote lang="es">
				{resolverTexto(bloque.texto)}<cite>— {bloque.fuente}</cite>
			</blockquote>
		{/if}
	{/each}
{/snippet}

<section id={seccion.id} class="doc-seccion">
	<div class="doc-apertura">
		<h2>{seccion.title}{#if medir}<span class="doc-marca-ancla">SECCION:{seccion.id}</span>{/if}</h2>
	</div>
	{@render bloques(seccion.bloques, 2)}
	{#if seccion.id === 'resultados'}
		<div class="doc-metricas">
			{#each metricas as [k, v], mi (mi)}<div class="doc-metrica">
					<strong>{v.valor}{v.unidad ?? ''}</strong><span>{v.etiqueta}</span>
				</div>{/each}
		</div>
	{/if}
	{#if seccion.subsecciones}
		{#each seccion.subsecciones as sub, si (si)}
			<section id={sub.id}>
				<h3>{sub.title}</h3>
				{@render bloques(sub.bloques, 3)}
			</section>
		{/each}
	{/if}
</section>
