<script lang="ts">
	/**
	 * @component PostaPapel
	 * @description Envoltorio papelito de la posta: giro leve determinista
	 *              por id (±2°, anulado con reduced-motion), pin/chincheta
	 *              arriba con el acento de la categoría, recorte de borde
	 *              (clip-path por id), tinta pastel con variación por id,
	 *              textura de papel y tipografía del estilo. La sombra usa
	 *              drop-shadow filtrado por el clip (el box-shadow quedaría
	 *              rectangular). No toca el contenido ni las acciones.
	 *
	 * @prop {string} id - Id de la posta (seed del recorte y del giro).
	 * @prop {PostaEstilo} estilo - Estilo normalizado de la posta.
	 * @prop {string} [pin] - Color del pin (acento de la categoría).
	 */

	import { clipPapel, rotacionPapel, tintaFondo, tintaTextoFondo, papelDeCategoria, conCinta } from '$lib/features/postas/papel';
	import { normalizarEstilo, type PostaEstilo } from '$lib/domain/posta';
	import type { Snippet } from 'svelte';

	interface Props {
		/** Id de la posta (seed del recorte único). */
		id: string;
		/** Estilo crudo o normalizado de la API. */
		estilo: PostaEstilo | unknown;
		/** Color del pin (acento de la categoría); sin pin si es null. */
		pin?: string | null;
		/** Categoría: define el color de papel y cinta/pin. */
		categoria?: string;
		/** Contenido de la card (se conserva tal cual). */
		children: Snippet;
	}

	let { id, estilo, pin = null, categoria = '', children }: Props = $props();

	let e: PostaEstilo = $derived(normalizarEstilo(estilo));
	let papelCat = $derived(categoria ? papelDeCategoria(categoria) : null);
	let clip: string | null = $derived(clipPapel(e.borde, e.intensidad, id));
	// Si hay categoría conocida, manda su papel de feria; si no, la tinta del estilo.
	let fondo: string = $derived(papelCat && categoria ? papelCat.tinta : tintaFondo(id, e.textura, e.tinta));
	// Tinta de texto a juego con el pastel: vale en ambos temas porque el fondo no muta.
	let ink: string = $derived(tintaTextoFondo(fondo));
	// Giro leve determinista por id; reduced-motion lo anula en CSS.
	let giro: number = $derived(rotacionPapel(id));
	// Algunos papeles van con cinta (determinista por id) en vez de pin.
	let cinta = $derived(conCinta(id));
	let colorSujeta = $derived(papelCat?.cinta ?? pin);

</script>

<div class="giro" style="transform: rotate({giro}deg);">
	<div
		class="papelito textura-{e.textura} fuente-{e.fuente}"
		class:papel-recortado={clip !== null}
		style="{clip ? `clip-path: ${clip};` : ''} background-color: {fondo}; --papel-ink: {ink};"
	>
		{#if cinta}
			<span class="cinta" style="background: {colorSujeta};" aria-hidden="true"></span>
		{:else if colorSujeta}
			<span class="pin" style="background: {colorSujeta};" aria-hidden="true"></span>
		{:else if pin}
			<span class="pin" style="background: {pin};" aria-hidden="true"></span>
		{/if}
		{@render children()}
	</div>
</div>

<style>
	.giro {
		transform-origin: 50% 0;
	}
	.papelito {
		position: relative;
		/* El texto hereda la tinta calculada (vale en ambos temas); los
		 * acentos/badges traen color propio y no se tocan. */
		color: var(--papel-ink);
		/* Lugar para el pin arriba del papelito. */
		padding-top: 0.75rem;
		/* Sombra que acompaña el recorte: el clip mata el box-shadow. */
		filter: drop-shadow(0 6px 14px rgb(23 23 26 / 0.22));
		/* Hover: el papel se levanta (translateY + sombra más honda). */
		transition:
			translate var(--duration-base) var(--ease-out),
			filter var(--duration-base) var(--ease-out);
	}
	.giro:hover .papelito {
		translate: 0 -4px;
		filter: drop-shadow(0 14px 22px rgb(23 23 26 / 0.32));
	}
	/* Tira de cinta adhesiva arriba, levemente rotada y traslúcida. */
	.cinta {
		position: absolute;
		top: -9px;
		left: 50%;
		width: 84px;
		height: 22px;
		transform: translateX(-50%) rotate(-3deg);
		opacity: 0.82;
		box-shadow: 0 1px 3px rgb(23 23 26 / 0.3);
		clip-path: polygon(2% 0, 98% 4%, 100% 96%, 0 100%);
	}
	/* Chincheta arriba, centrada, con brillo y sombra sobrios. */
	.pin {
		position: absolute;
		top: 2px;
		left: 50%;
		width: 14px;
		height: 14px;
		border-radius: 9999px;
		transform: translateX(-50%);
		background-image: radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.55), transparent 55%);
		box-shadow:
			0 1px 2px rgb(23 23 26 / 0.5),
			inset 0 -1px 2px rgb(0 0 0 / 0.3);
	}
	/* Título/cuerpo/meta usan text-ink-* del tema: se remapean a la tinta
	 * del pastel (el fondo no muta con el tema). Sin capa: le gana al
	 * utility de Tailwind sin !important. */
	.papelito :global(.text-ink-900) {
		color: var(--papel-ink);
	}
	.papelito :global(.text-ink-700) {
		color: color-mix(in srgb, var(--papel-ink) 82%, transparent);
	}
	.papelito :global(.text-ink-600) {
		color: color-mix(in srgb, var(--papel-ink) 68%, transparent);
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
	/* La rotación es decorativa: no se mueve si el usuario la reduce. */
	@media (prefers-reduced-motion: reduce) {
		.giro {
			transform: none;
		}
		.giro:hover .papelito {
			translate: none;
		}
		.papelito {
			transition: none;
		}
	}
</style>
