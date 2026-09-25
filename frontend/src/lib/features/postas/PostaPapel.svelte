<script lang="ts">
	/**
	 * @component PostaPapel
	 * @description Envoltorio papelito de la posta: recorte de borde
	 *              (clip-path determinista por id), tinta pastel con variación
	 *              por id, textura de papel y tipografía del estilo. La sombra
	 *              usa drop-shadow filtrado por el clip (el box-shadow quedaría
	 *              rectangular). Reemplaza el borde plano de la card sin tocar
	 *              su contenido ni sus acciones.
	 *
	 * @prop {string} id - Id de la posta (seed del recorte).
	 * @prop {PostaEstilo} estilo - Estilo normalizado de la posta.
	 */

	import { clipPapel, tintaFondo } from '$lib/features/postas/papel';
	import { normalizarEstilo, type PostaEstilo } from '$lib/domain/posta';
	import type { Snippet } from 'svelte';

	interface Props {
		/** Id de la posta (seed del recorte único). */
		id: string;
		/** Estilo crudo o normalizado de la API. */
		estilo: PostaEstilo | unknown;
		/** Contenido de la card (se conserva tal cual). */
		children: Snippet;
	}

	let { id, estilo, children }: Props = $props();

	let e: PostaEstilo = $derived(normalizarEstilo(estilo));
	let clip: string | null = $derived(clipPapel(e.borde, e.intensidad, id));
	let fondo: string = $derived(tintaFondo(id, e.textura, e.tinta));
</script>

<div
	class="papelito textura-{e.textura} fuente-{e.fuente}"
	class:papel-recortado={clip !== null}
	style="{clip ? `clip-path: ${clip};` : ''} background-color: {fondo};"
>
	{@render children()}
</div>

<style>
	.papelito {
		position: relative;
		/* Sombra que acompaña el recorte: el clip mata el box-shadow. */
		filter: drop-shadow(0 6px 14px rgb(23 23 26 / 0.22));
	}
	/* El clip-path manda: sin radio cuando hay recorte. */
	.papel-recortado {
		border-radius: 0;
	}
	.fuente-display :global(h3) {
		font-family: var(--font-display);
	}
	.fuente-texto :global(h3) {
		font-family: var(--font-body);
	}
	.fuente-mono :global(h3) {
		font-family: ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace;
	}
</style>
