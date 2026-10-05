<!--
TYPE: Functional
ROLE: Única fuente de la marca Posta (wordmark con pelota e isotipo péndulo)
RESPONSIBILITY: Dibujar el logotipo como SVG con trazados propios sin depender de la fuente
MAIN OPERATION: Renderiza las variantes full, icon_mark y monochrome con área de respeto y mínimo
-->
<script lang="ts">
	/**
	 * @component Logo
	 * @description Marca Posta (DIS-26): wordmark geométrico propio en
	 *              minúsculas + pelota (círculo brand). Isotipo péndulo:
	 *              palito vertical que sostiene la pelota al centro.
	 *              Todo con primitivas verificables (rects + anillos
	 *              concéntricos con evenodd + una ese de trazo con remates
	 *              redondos), sin <text>: no depende de la carga de Barlow. Área de respeto:
	 *              media altura de la «p»; mínimo 16 px de height.
	 *
	 * @prop {'full'|'icon_mark'|'monochrome'} variant - full: header y acceso;
	 *   icon_mark: favicon e iconos; monochrome: impresión en ink-900.
	 * @prop {number} height - Altura en px (mínimo 16).
	 * @prop {string} label - Nombre accesible; por defecto «Posta, inicio».
	 */
	type Props = {
		variant?: 'full' | 'icon_mark' | 'monochrome';
		height?: number;
		label?: string;
		clase?: string;
	};

	let { variant = 'full', height = 24, label = 'Posta, inicio', clase = '' }: Props = $props();

	// Propósito: respeta el mínimo de 16 px; si piden menos, se fija en 16.
	let h = $derived(Math.max(16, height));
	// Propósito: decide el color de letras y pin según variant y tema.
	let ink = $derived(variant === 'icon_mark' ? 'var(--color-on-brand)' : 'currentColor');
	let pin = $derived(variant === 'monochrome' ? 'currentColor' : 'var(--color-brand)');
	let bg = $derived('var(--color-brand)');
</script>

{#if variant === 'icon_mark'}
	<svg
		width={h}
		height={h}
		viewBox="0 0 32 32"
		role="img"
		aria-label={label}
		class={clase}
		style="display:inline-block;vertical-align:middle"
	>
		<rect x="0" y="0" width="32" height="32" rx="7" fill={bg} />
		<!-- Isotipo péndulo: palito vertical que sostiene la pelota al centro. -->
		<rect x="15" y="5" width="2" height="22" fill={ink} />
		<circle cx="16" cy="16" r="6.5" fill={ink} />
	</svg>
{:else}
	<svg
		height={h}
		width={h * 3.07}
		viewBox="0 0 92 30"
		role="img"
		aria-label={label}
		class={clase}
		style="display:inline-block;vertical-align:middle;max-width:100%;height:auto"
	>
		<!-- Wordmark geométrico propio «posta» en minúsculas: anillos
		     concéntricos (p, o, a) + rects (t) + ese de trazo. -->
		<g fill={ink} fill-rule="evenodd">
			<!-- p: asta + anillo -->
			<path
				d="M6 2 h3.2 v24 h-3.2 z M6.4 15 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 z M9.6 15 a3.8 3.8 0 1 0 7.6 0 a3.8 3.8 0 1 0 -7.6 0 z"
			/>
			<!-- o: anillo -->
			<path
				d="M22 15 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 z M25.2 15 a3.8 3.8 0 1 0 7.6 0 a3.8 3.8 0 1 0 -7.6 0 z"
			/>
			<!-- a: anillo + asta derecha -->
			<path
				d="M63 15 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 z M66.2 15 a3.8 3.8 0 1 0 7.6 0 a3.8 3.8 0 1 0 -7.6 0 z M73.8 8 h3.2 v16 h-3.2 z"
			/>
		</g>
		<!-- s: trazo con remates redondos -->
		<path
			d="M49 11.5 C49 9 46.5 8 43.8 8 C41 8 39 9.6 39 12 C39 14 40.6 15.2 43.2 15.7 L47.8 16.6 C50.4 17.1 52 18.4 52 20.8 C52 23.2 49.4 24.5 46.4 24.5 C43.2 24.5 40.8 23 40.2 20.5"
			fill="none"
			stroke={ink}
			stroke-width="3.4"
			stroke-linecap="round"
		/>
		<!-- t: asta + travesaño -->
		<g fill={ink}>
			<rect x="54.6" y="2" width="3.2" height="22" />
			<rect x="51" y="9.4" width="10.4" height="3.2" />
		</g>
		<!-- Pelota: círculo brand al final del wordmark. -->
		<circle cx="85" cy="15" r="3.9" fill={pin} />
	</svg>
{/if}
