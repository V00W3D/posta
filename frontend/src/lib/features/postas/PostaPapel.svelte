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

<div class="giro">
	<div
		class="papelito"
		style="background-color: var(--color-paper-raised); --papel-ink: var(--color-ink-900); border-top: 3px solid {colorSujeta ?? 'var(--color-ink-300)'};"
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
		transform: none;
	}
	.papelito {
		position: relative;
		color: var(--papel-ink);
		padding-top: 0.75rem;
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-sm);
		/* Hover: el papel se levanta (translateY + sombra más honda). */
		transition:
			translate var(--duration-base) var(--ease-out),
			filter var(--duration-base) var(--ease-out);
	}
	.giro:hover .papelito {
		translate: 0 -4px;
		filter: drop-shadow(0 14px 22px color-mix(in srgb, var(--color-ink-900) 32%, transparent));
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
		box-shadow: var(--shadow-sm);
		clip-path: polygon(2% 0, 98% 4%, 100% 96%, 0 100%);
	}
	/* Chincheta arriba, centrada, con brillo y sombra sobrios. */
	.pin {
		position: absolute;
		top: 2px;
		left: 50%;
		width: 14px;
		height: 14px;
		border-radius: var(--radius-full);
		transform: translateX(-50%);
		background-image: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--color-paper-raised) 55%, transparent),
			transparent 55%
		);
		box-shadow:
			0 1px 2px color-mix(in srgb, var(--color-ink-900) 50%, transparent),
			inset 0 -1px 2px color-mix(in srgb, var(--color-ink-900) 30%, transparent);
	}
	/* Clip metálico arriba: rectángulo plateado con ranura. */
	.clip {
		position: absolute;
		top: -10px;
		left: 50%;
		width: 46px;
		height: 20px;
		transform: translateX(-50%);
		border-radius: var(--radius-sm);
		background: linear-gradient(
			180deg,
			var(--color-ink-200) 0%,
			color-mix(in srgb, var(--color-ink-300) 80%, var(--color-ink-600)) 55%,
			var(--color-ink-200) 100%
		);
		box-shadow:
			var(--shadow-sm),
			inset 0 1px 1px color-mix(in srgb, var(--color-paper-raised) 70%, transparent);
	}
	.clip::after {
		content: '';
		position: absolute;
		inset: 7px 6px;
		border: 1px solid color-mix(in srgb, var(--color-ink-700) 60%, transparent);
		border-radius: var(--radius-xs);
	}
	/* Cinta doble en esquinas superiores: dos tiritas traslúcidas. */
	.cinta-esq {
		position: absolute;
		top: -8px;
		width: 44px;
		height: 18px;
		background: color-mix(in srgb, var(--color-paper-raised) 75%, var(--color-corcho));
		box-shadow: var(--shadow-sm);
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
		border-radius: var(--radius-full);
		border: 5px solid color-mix(in srgb, var(--color-marco) 16%, transparent);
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
