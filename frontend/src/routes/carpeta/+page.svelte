<script lang="ts">
	/**
	 * @component CarpetaPage
	 * @description Carpeta de presentación TFI como documento paginado A4:
	 *              Paged.js la compone en hojas reales (encabezado repetido,
	 *              pie "N de M", índice con números). Si Paged.js falla, queda
	 *              la vista continua con cortes por sección. Fuera de la
	 *              navegación principal (URL directa).
	 */

	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { SECCIONES } from '$lib/features/carpeta/contenido';
	import { PORTADA } from '$lib/features/carpeta/contenido/portada';
	import { loadPaged } from '$lib/features/carpeta/paged';
	import Portada from '$lib/features/carpeta/Portada.svelte';
	import Indice from '$lib/features/carpeta/Indice.svelte';
	import Seccion from '$lib/features/carpeta/Seccion.svelte';

	let paginado = $state(false);

	function imprimir() {
		window.print();
	}

	onMount(async () => {
		if (!browser) return;
		try {
			const Previewer = await loadPaged();
			const origen = document.getElementById('carpeta-origen');
			const destino = document.getElementById('carpeta-paginas');
			if (!origen || !destino) return;
			// Clon limpio sin ancestros: si Paged.js recibe el nodo con su
			// cadena (html>body>...>origen), rebuildAncestors la clona vacía
			// en la página 1 y deja un hueco. En un div pelado no hay nada
			// que reconstruir. El @page va explícito como objeto: el escaneo
			// de hojas del documento falla en silencio y caería a Letter.
			const limpio = document.createElement('div');
			limpio.append(...Array.from(origen.childNodes).map((n) => n.cloneNode(true)));
			await new Previewer().preview(
				limpio,
				[{ inline: '@page{size:A4;margin:30mm 16mm 25mm}' }],
				destino
			);
			numerar(destino);
			paginado = true;
		} catch (e) {
			console.warn('Paged.js no disponible; se usa vista continua.', e);
		}
	});

	/**
	 * Post-proceso sobre las hojas ya compuestas: encabezado repetido, pie
	 * "N de M" y números reales en el índice. Se hace por DOM (no por
	 * margin-boxes CSS: el pipeline de margin-content no rinde en este
	 * entorno, verificado), así que es inspeccionable y sale en el PDF.
	 */
	function numerar(destino: HTMLElement) {
		const hojas = Array.from(destino.querySelectorAll('.pagedjs_page'));
		hojas.forEach((hoja, i) => {
			const n = i + 1;
			(hoja as HTMLElement).style.position = 'relative';
			const head = document.createElement('div');
			head.className = 'hoja-cabecera';
			head.textContent = 'UTN-FRT · TUP — Posta, carpeta TFI';
			hoja.prepend(head);
			const pie = document.createElement('div');
			pie.className = 'hoja-pie';
			pie.textContent = `Página ${n} de ${hojas.length}`;
			hoja.append(pie);
		});
		for (const slot of Array.from(destino.querySelectorAll<HTMLElement>('[data-indice-para]'))) {
			const id = slot.dataset.indicePara;
			if (!id) continue;
			const seccion = destino.querySelector(`#${CSS.escape(id)}`);
			const hoja = seccion?.closest('.pagedjs_page');
			const num = hoja?.getAttribute('data-page-number');
			if (num) slot.textContent = num;
		}
	}
</script>

<svelte:head>
	<title>Carpeta TFI — Posta</title>
</svelte:head>

<div class="documento">
	<div class="no-print barra">
		<a href="/">← Volver a la cartelera</a>
		<button type="button" onclick={imprimir}>Imprimir / Guardar PDF</button>
	</div>

	<div id="carpeta-origen" class="carpeta" hidden={paginado}>
		<Portada portada={PORTADA} />
		<Indice secciones={SECCIONES} />
		{#each SECCIONES as seccion (seccion.id)}
			<Seccion {seccion} />
		{/each}

		<footer class="hoja pie">
			<p>
				Posta — Cartelera hiperlocal verificada · TFI TUP Plan 2024 · UTN-FRT · Documento
				generado desde la app (ruta /carpeta)
			</p>
		</footer>
	</div>
	<div id="carpeta-paginas"></div>
</div>

<style>
	.documento {
		background: var(--color-paper);
		color: var(--color-ink-900);
	}
	.carpeta {
		max-width: 44rem;
		margin: 0 auto;
		padding: 2rem 1.25rem 4rem;
	}
	.barra {
		display: flex;
		justify-content: space-between;
		align-items: center;
		max-width: 44rem;
		margin: 0 auto;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--color-ink-300);
	}
	.barra a {
		color: var(--color-ink-600);
		text-decoration: none;
	}
	.barra a:hover {
		color: var(--color-brand);
		text-decoration: underline;
	}
	.barra button {
		cursor: pointer;
		background: var(--color-brand);
		color: var(--color-on-brand);
		border-radius: var(--radius-xs);
		padding: 0.5rem 1rem;
		font-size: var(--text-caption);
		font-weight: 600;
	}
	.pie {
		color: var(--color-ink-600);
		font-size: var(--text-caption);
		border-top: 1px solid var(--color-ink-300);
		padding-top: 1rem;
	}
	/* Encabezado y pie inyectados por JS en cada hoja compuesta.
	 * Van absolutos en la zona de márgenes (el layout ya la reserva),
	 * así nunca pisan el contenido ni dependen de margin-boxes CSS.
	 * :global porque los nodos los crea document.createElement (sin
	 * hash de scope de Svelte); sin esto quedan static y engordan la
	 * hoja +48px en impresión (37 páginas en vez de 18). */
	:global(.pagedjs_page) {
		position: relative;
	}
	:global(.hoja-cabecera) {
		position: absolute;
		/* Dentro de la hoja (margen 0 en papel: lo que sale de la caja
		 * cae en otra página física). top 16mm = zona alta vacía. */
		top: 16mm;
		left: 0;
		right: 0;
		font-size: var(--text-micro);
		font-weight: 600;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: var(--color-ink-600);
		border-bottom: 1px solid var(--color-ink-300);
		padding-bottom: 0.25rem;
	}
	:global(.hoja-pie) {
		position: absolute;
		/* bottom 14mm = zona baja vacía; fuera de la caja derrama. */
		bottom: 14mm;
		left: 0;
		right: 0;
		font-size: var(--text-caption);
		color: var(--color-ink-600);
		border-top: 1px solid var(--color-ink-300);
		padding-top: 0.25rem;
		text-align: center;
	}
	/* El @page de layout (A4 + márgenes 30/16/25) viaja como objeto en el
	 * preview() de arriba: el escaneo de hojas del documento lo ignora.
	 * En impresión rige el inyectado en beforeprint (margen 0). */
	/* Hojas apiladas en pantalla cuando Paged.js compone. */
	:global(.pagedjs_pages) {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.5rem;
		padding: 2rem 1rem 4rem;
		background: var(--color-ink-200);
	}
	:global(.pagedjs_page) {
		background: #fff;
		box-shadow:
			0 1px 1px rgb(23 23 26 / 0.05),
			0 6px 20px -8px rgb(23 23 26 / 0.18);
	}
	@media print {
		/* En papel las hojas van pegadas: el gap/padding de pantalla
		 * partiría cada hoja en dos páginas físicas. */
		:global(.pagedjs_pages) {
			display: block;
			gap: 0;
			padding: 0;
			background: none;
		}
		:global(.pagedjs_page) {
			box-shadow: none;
			margin: 0;
		}
		/* Papel blanco y tinta oscura aunque el tema sea dark. */
		.documento {
			--color-paper: #ffffff;
			--color-paper-raised: #ffffff;
			--color-ink-900: #17171a;
			--color-ink-700: #3a3b40;
			--color-ink-600: #5b5c62;
			--color-ink-300: #dfdbd1;
			--color-brand: #9c4a24;
		}
		.no-print {
			display: none;
		}
		.hoja tr {
			break-inside: avoid;
		}
	}
</style>
