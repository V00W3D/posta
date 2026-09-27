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

	import {
		clipPapel,
		rotacionPapel,
		tintaFondo,
		tintaTextoFondo,
		papelDeCategoria,
		conCinta,
		adornoPapel
	} from '$lib/features/postas/papel';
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
	let fondo: string = $derived(
		papelCat && categoria ? papelCat.tinta : tintaFondo(id, e.textura, e.tinta)
	);
	// Tinta de texto a juego con el pastel: vale en ambos temas porque el fondo no muta.
	let ink: string = $derived(tintaTextoFondo(fondo));
	// Giro leve determinista por id; reduced-motion lo anula en CSS.
	let giro: number = $derived(rotacionPapel(id));
	// Algunos papeles van con cinta (determinista por id) en vez de pin.
	let cinta = $derived(conCinta(id));
	let colorSujeta = $derived(papelCat?.cinta ?? pin);
	// Adorno extra determinista por id (además del pin/cinta).
	let adorno = $derived(adornoPapel(id));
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
		{#if adorno === 'clip'}
			<span class="clip" aria-hidden="true"></span>
		{:else if adorno === 'doble'}
			<span class="cinta-esq izq" aria-hidden="true"></span>
			<span class="cinta-esq der" aria-hidden="true"></span>
		{:else if adorno === 'cafe'}
			<span class="cafe" aria-hidden="true"></span>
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
	/* Clip metálico arriba: rectángulo plateado con ranura. */
	.clip {
		position: absolute;
		top: -10px;
		left: 50%;
		width: 46px;
		height: 20px;
		transform: translateX(-50%);
		border-radius: 3px;
		background: linear-gradient(180deg, #d7dce2 0%, #9aa3ad 55%, #c3cad2 100%);
		box-shadow:
			0 1px 3px rgb(23 23 26 / 0.4),
			inset 0 1px 1px rgb(255 255 255 / 0.7);
	}
	.clip::after {
		content: '';
		position: absolute;
		inset: 7px 6px;
		border: 1px solid rgb(60 65 72 / 0.6);
		border-radius: 2px;
	}
	/* Cinta doble en esquinas superiores: dos tiritas traslúcidas. */
	.cinta-esq {
		position: absolute;
		top: -8px;
		width: 44px;
		height: 18px;
		background: rgb(240 235 210 / 0.75);
		box-shadow: 0 1px 2px rgb(23 23 26 / 0.25);
	}
	.cinta-esq.izq {
		left: 6px;
		transform: rotate(-38deg);
	}
	.cinta-esq.der {
		right: 6px;
		transform: rotate(38deg);
	}
	/* Mancha de café sutil: anillo traslúcido abajo a la derecha. */
	.cafe {
		position: absolute;
		right: 14px;
		bottom: 18px;
		width: 52px;
		height: 52px;
		border-radius: 9999px;
		border: 5px solid rgb(122 84 40 / 0.16);
		filter: blur(0.4px);
		pointer-events: none;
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
	/* Tipografía del papelito: título con aire, cuerpo legible, meta compacta. */
	.papelito :global(h3) {
		line-height: 1.25;
		letter-spacing: -0.01em;
		margin-bottom: 0.25rem;
		text-wrap: balance;
	}
	.papelito :global(p) {
		line-height: 1.45;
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
