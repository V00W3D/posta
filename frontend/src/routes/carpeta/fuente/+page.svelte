<!-- TYPE: Functional
ROLE: Página /carpeta/fuente que compone el documento A4 con Paged.js y CSS nativo.
RESPONSIBILITY: Orquestar portada, índice, secciones y búsqueda local con paginación y aviso de fallo.
MAIN OPERATION: Paginar con Paged.js tras esperar recursos; imprime o descarga PDF.
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { SECCIONES } from '$lib/features/carpeta/contenido';
	import { PORTADA } from '$lib/features/carpeta/contenido/portada';
	import { loadPaged, esperarLista, AT_PAGE_CARPETA } from '$lib/features/carpeta/paged';
	import '$lib/features/carpeta/documento.css';
	import Portada from '$lib/features/carpeta/Portada.svelte';
	import Aprobacion from '$lib/features/carpeta/Aprobacion.svelte';
	import logoUtnUrl from '$lib/assets/utn-tuc.png';
	import brandMarkUrl from '$lib/assets/posta-logo.png';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Indice from '$lib/features/carpeta/Indice.svelte';
	import Seccion from '$lib/features/carpeta/Seccion.svelte';

	let paginado = $state(false);
	let fallo = $state(false);
	let impresionBloqueada = $derived(fallo && !paginado);
	let busqueda = $state('');
	// Índice local barato (R21): se deriva del mismo contenido fuente en build,
	// sin servicio externo; solo enlaza a las anclas de sección, no filtra el documento.
	let resultados = $derived.by(() => {
		const q = busqueda.trim().toLowerCase();
		if (q.length < 2) return [];
		return SECCIONES.filter((s) => JSON.stringify(s).toLowerCase().includes(q)).map((s) => ({
			id: s.id,
			numero: s.numero,
			title: s.title
		}));
	});

	const imprimir = () => {
		if (impresionBloqueada) return;
		window.print();
	}
	// Propósito: números de página del índice sin target-counter (Paged.js no lo
	// resuelve en este flujo); recorre las hojas una vez y rellena cada entrada.
	const completarIndice = (destino: Element): void => {
		const hojas = Array.from(destino.querySelectorAll('.pagedjs_page'));
		const pageOf = new Map<string, number>();
		hojas.forEach((hoja, i) => {
			for (const el of Array.from(hoja.querySelectorAll('[id]'))) {
				const id = (el as HTMLElement).id;
				if (id && !pageOf.has(id)) pageOf.set(id, i + 1);
			}
		});
		for (const a of Array.from(destino.querySelectorAll('.doc-indice a[href^="#"]'))) {
			const id = (a.getAttribute('href') ?? '').slice(1);
			const celda = a.closest('td');
			const pag = celda?.nextElementSibling;
			const slots = [
				...Array.from(a.querySelectorAll('.doc-pag-num')),
				...(pag ? Array.from(pag.querySelectorAll('.doc-pag-num')) : [])
			];
			for (const slot of slots) slot.textContent = String(pageOf.get(id) ?? '');
		}
	};
	// Propósito: encabezado/pie como texto DOM real por hoja (extraíble por
	// pdftotext); las cajas @page nativas no sirven: Chromium las ubica fuera
	// del área de texto y su `content:` no se extrae. La portada (hoja 1) queda limpia.
	// Propósito: motivo grafo tenue en la esquina inferior de cada hoja interior.
	const PAGE_MARK = `<svg viewBox="0 0 100 80" aria-hidden="true"><g stroke="currentColor" stroke-width="1"><line x1="29.0" y1="42.7" x2="39.6" y2="46.2" /><line x1="29.0" y1="42.7" x2="11.1" y2="60.2" /><line x1="29.0" y1="42.7" x2="30.7" y2="24.1" /><line x1="39.6" y1="46.2" x2="11.1" y2="60.2" /><line x1="39.6" y1="46.2" x2="30.7" y2="24.1" /><line x1="60.1" y1="13.9" x2="76.9" y2="38.6" /><line x1="60.1" y1="13.9" x2="61.1" y2="19.0" /><line x1="89.7" y1="38.2" x2="76.9" y2="38.6" /><line x1="89.7" y1="38.2" x2="61.1" y2="19.0" /><line x1="76.9" y1="38.6" x2="61.1" y2="19.0" /></g><g fill="currentColor"><circle cx="29.0" cy="42.7" r="2.2" /><circle cx="39.6" cy="46.2" r="1.4" /><circle cx="60.1" cy="13.9" r="1.4" /><circle cx="11.1" cy="60.2" r="1.4" /><circle cx="30.7" cy="24.1" r="1.4" /><circle cx="89.7" cy="38.2" r="1.4" /><circle cx="76.9" cy="38.6" r="1.4" /><circle cx="61.1" cy="19.0" r="1.4" /></g></svg>`;
	const inyectarEncabezadoPie = (destino: Element): void => {
		const hojas = Array.from(destino.querySelectorAll('.pagedjs_page'));
		const total = hojas.length;
		let corrido = '';
		hojas.forEach((hoja, i) => {
			const area = hoja.querySelector('.pagedjs_area');
			const h2 = area?.querySelector('h2');
			if (h2?.textContent?.trim()) corrido = h2.textContent.trim().replace(/\s+/g, ' ');
			if (i === 0) return;
			const cab = document.createElement('div');
			cab.className = 'doc-pagina-cabecera';
			cab.setAttribute('aria-hidden', 'true');
			const izq = document.createElement('span');
			izq.className = 'doc-cab-izq';
			const logoUtn = document.createElement('img');
			logoUtn.src = logoUtnUrl;
			logoUtn.alt = '';
			izq.append(logoUtn);
			const der = document.createElement('span');
			der.className = 'doc-titulo-corrido';
			der.textContent = corrido;
			const brandMark = document.createElement('img');
			brandMark.src = brandMarkUrl;
			brandMark.alt = '';
			cab.append(izq, der, brandMark);
			const pie = document.createElement('div');
			pie.className = 'doc-pagina-pie';
			pie.setAttribute('aria-hidden', 'true');
			const pieIzq = document.createElement('span');
			pieIzq.textContent = 'Posta — Trabajo Final Integrador';
			const pieDer = document.createElement('span');
			pieDer.className = 'doc-num-pag';
			pieDer.textContent = `Página ${i + 1} de ${total}`;
			pie.append(pieIzq, pieDer);
			const agua = document.createElement('div');
			agua.className = 'doc-marca-pagina';
			agua.setAttribute('aria-hidden', 'true');
			agua.innerHTML = PAGE_MARK;
			hoja.append(cab, agua, pie);
		});
	}
	// Propósito: componer hojas A4; avisa y bloquea impresión si Paged.js falla.
	onMount(async () => {
		if (!browser) return;
		try {
			const Previewer = await loadPaged();
			const origen = document.getElementById('carpeta-origen');
			const destino = document.getElementById('carpeta-paginas');
			if (!origen || !destino) return;
			await esperarLista(origen);
			const limpio = document.createElement('div');
			limpio.append(...Array.from(origen.childNodes).map((n) => n.cloneNode(true)));
			// Único @page: AT_PAGE_CARPETA (paged.ts) + documento.css; paged.js no lo detecta
			// por escaneo automático (cae a Letter): el inline va a Paged.js, el CSS a impresión.
			// Test en contenido.test.ts compara size + márgenes (no-frágil).
			await new Previewer().preview(limpio, [{ inline: AT_PAGE_CARPETA }], destino);
			inyectarEncabezadoPie(destino);
			completarIndice(destino);
			paginado = true;
			document.body.dataset.carpetaLista = 'true';
		} catch {
			// Paged.js no disponible: se marca el fallo sin consola (INFRA-12).
			fallo = true;
			document.body.dataset.carpetaLista = 'error';
		}
	});
</script>

<svelte:head><title>Carpeta TFI — Posta</title></svelte:head>

<div class="doc-carpeta">
	<div class="doc-barra no-print">
		<a href="/feed"><Icon name="ArrowLeft" /> Volver al feed</a>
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
			<a class="doc-boton" href="/carpeta" aria-label="Ver PDF (solo admin)">Ver PDF</a>
			<button type="button" onclick={imprimir} disabled={impresionBloqueada}>Imprimir</button>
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
	<p class="doc-nota-print no-print">
		Tamaño A4 · Márgenes: Ninguno · Escala 100 % · desactivar encabezados y pies del navegador
	</p>
	{#if fallo}
		<p role="alert" class="doc-aviso">
			{caida('paginar el documento: la impresión está deshabilitada. Reintentá cargar /carpeta/fuente')}
		</p>
	{/if}
	<div id="carpeta-origen" hidden={paginado}>
		<Portada portada={PORTADA} />
		<Indice secciones={SECCIONES} />
		{#each SECCIONES as seccion (seccion.id)}
			<Seccion {seccion} />
		{/each}
		<Aprobacion portada={PORTADA} />
	</div>
	<div id="carpeta-paginas"></div>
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
	.doc-resultados ul {
		margin: 0.25rem 0 0;
		padding-left: 1.25rem;
	}
	.doc-boton {
		display: inline-block;
		background: var(--doc-acento, #9c4a24);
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
	.doc-barra button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	@media print {
		.no-print {
			display: none !important;
		}
	}
</style>
