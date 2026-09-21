<!-- TYPE: Functional
ROLE: Página /carpeta que compone el documento A4 con Paged.js y CSS nativo.
RESPONSIBILITY: Orquestar portada, índice y secciones con paginación y aviso de fallo.
MAIN OPERATION: Paginar con Paged.js tras esperar recursos; imprime o descarga PDF.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
		import { SECCIONES } from '$lib/features/carpeta/contenido';
	import { PORTADA } from '$lib/features/carpeta/contenido/portada';
	import { loadPaged, esperarLista } from '$lib/features/carpeta/paged';
	import '$lib/features/carpeta/documento.css';
	import Portada from '$lib/features/carpeta/Portada.svelte';
	import Indice from '$lib/features/carpeta/Indice.svelte';
	import Seccion from '$lib/features/carpeta/Seccion.svelte';

	let paginado = $state(false);
	let fallo = $state(false);
	let impresionBloqueada = $derived(fallo && !paginado);

	function imprimir() {
		if (impresionBloqueada) return;
		window.print();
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
			// Único @page definitivo vive en documento.css; paged.js no lo detecta
			// por escaneo automático en este build (cae a Letter), así que se
			// pasa explícito como inline idéntico al de documento.css para
			// paginación. La impresión directa usa el de documento.css.
			// Test en contenido.test.ts verifica que ambos no diverjan.
			const atPage =
				'@page{size:A4;margin:24mm 16mm 20mm 16mm;@top-left{content:"UTN-FRT";font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;border-bottom:0.5pt solid #c9c4b8;padding-bottom:3pt}@top-center{content:"";border-bottom:0.5pt solid #c9c4b8}@top-right{content:string(titulo-corriente,first);font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;text-align:right;border-bottom:0.5pt solid #c9c4b8;padding-bottom:3pt}@bottom-left{content:"Posta \\2014 Trabajo Final Integrador";font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;border-top:0.5pt solid #c9c4b8;padding-top:3pt}@bottom-right{content:"P\\00e1gina " counter(page) " de " counter(pages);font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;text-align:right;border-top:0.5pt solid #c9c4b8;padding-top:3pt}} @page portada{margin:20mm 16mm 20mm 16mm;@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@bottom-left{content:none;border:none}@bottom-right{content:none;border:none}} .doc-portada{page:portada;break-after:page} .doc-seccion{break-before:page} .doc-indice{break-after:page} h2{string-set:titulo-corriente content()}';
			await new Previewer().preview(limpio, [{ inline: atPage }], destino);
			paginado = true;
			document.body.dataset.carpetaLista = 'true';
		} catch (e) {
			console.warn('Paged.js no disponible.', e);
			fallo = true;
			document.body.dataset.carpetaLista = 'error';
		}
	});
</script>

<svelte:head><title>Carpeta TFI — Posta</title></svelte:head>

<div class="doc-carpeta">
	<div class="doc-barra no-print">
		<a href="/">← Volver a la cartelera</a>
		<span>
			<a class="doc-boton" href="/carpeta-tfi-posta.pdf" download aria-label="Descargar PDF">Descargar PDF</a>
			<button type="button" onclick={imprimir} disabled={impresionBloqueada}>Imprimir</button>
		</span>
	</div>
	<p class="doc-nota-print no-print">Tamaño A4 · Márgenes: Ninguno · Escala 100 % · desactivar encabezados y pies del navegador</p>
	{#if fallo}
		<p role="alert" class="doc-aviso">No se pudo paginar el documento: la impresión está deshabilitada. Reintentá cargar /carpeta.</p>
	{/if}
	<div id="carpeta-origen" hidden={paginado}>
		<Portada portada={PORTADA} />
		<Indice secciones={SECCIONES} />
		{#each SECCIONES as seccion (seccion.id)}
			<Seccion {seccion} />
		{/each}
	</div>
	<div id="carpeta-paginas"></div>
</div>

<style>
	.doc-barra span { display: flex; gap: 0.5rem; align-items: center; }
	.doc-boton { display: inline-block; background: var(--doc-acento, #9c4a24); color: #fff; padding: 0.5rem 1rem; border-radius: 2px; text-decoration: none; font-size: 9pt; font-weight: 600; }
	.doc-barra button { cursor: pointer; background: #fff; color: var(--doc-tinta, #17171a); border: 1px solid var(--doc-filete, #c9c4b8); padding: 0.5rem 1rem; border-radius: 2px; font-size: 9pt; font-weight: 600; }
	.doc-barra button:disabled { opacity: 0.5; cursor: not-allowed; }
	@media print { .no-print { display: none !important; } }
</style>
