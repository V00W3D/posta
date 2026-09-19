<script lang="ts">
	/**
	 * @component CarpetaPage
	 * @description Carpeta de presentación TFI como documento web: se lee en
	 *              pantalla y se exporta a PDF con Imprimir (A4, una sección
	 *              por hoja). Fuera de la navegación principal (URL directa).
	 */

	import { PORTADA, SECCIONES } from '$lib/features/carpeta/contenido';
	import Portada from '$lib/features/carpeta/Portada.svelte';
	import Indice from '$lib/features/carpeta/Indice.svelte';
	import Seccion from '$lib/features/carpeta/Seccion.svelte';

	function imprimir() {
		window.print();
	}
</script>

<svelte:head>
	<title>Carpeta TFI — Posta</title>
</svelte:head>

<div class="carpeta">
	<div class="no-print barra">
		<a href="/">← Volver a la cartelera</a>
		<button type="button" onclick={imprimir}>Imprimir / Guardar PDF</button>
	</div>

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

<style>
	.carpeta {
		max-width: 44rem;
		margin: 0 auto;
		padding: 2rem 1.25rem 4rem;
		background: var(--color-paper);
		color: var(--color-ink-900);
	}
	.barra {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 2rem;
		padding-bottom: 1rem;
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
	@media print {
		/* Papel blanco y tinta oscura aunque el tema sea dark. */
		.carpeta {
			--color-paper: #ffffff;
			--color-paper-raised: #ffffff;
			--color-ink-900: #17171a;
			--color-ink-700: #3a3b40;
			--color-ink-600: #5b5c62;
			--color-ink-300: #dfdbd1;
			--color-brand: #9c4a24;
			max-width: none;
			padding: 0;
		}
		.no-print {
			display: none;
		}
		.hoja tr {
			break-inside: avoid;
		}
	}
</style>
