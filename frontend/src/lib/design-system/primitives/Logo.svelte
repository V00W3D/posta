<!--
TYPE: Functional
ROLE: Única fuente de la marca Posta (wordmark con pin e isotipo)
RESPONSIBILITY: Dibujar el logotipo como SVG con trazados propios sin depender de la fuente
MAIN OPERATION: Renderiza las variantes full, icon_mark y monochrome con área de respeto y mínimo
-->
<script lang="ts">
	/**
	 * @component Logo
	 * @description Marca Posta (DIS-26): wordmark geométrico propio en
	 *              minúsculas + pin (círculo brand) e isotipo «p» blanca
	 *              sobre cuadrado brand. Todo con <path>/<circle>/<rect>,
	 *              sin <text>: no depende de la carga de Barlow. Las letras
	 *              son trazados geométricos propios (no la Barlow exacta),
	 *              documentados como tales. Área de respeto: media altura de
	 *              la «p»; mínimo 16 px de height (wordmark) y 16 px (isotipo).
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
		<!-- Isotipo «p»: asta vertical + panza, trazado propio con margen óptico 6 px. -->
		<path
			d="M11 6 v20 h2.6 v-6.2 h1.4 a5.4 5.4 0 0 0 0-10.8 h-4 z M14 11.4 h1 a2.4 2.4 0 0 1 0 4.8 h-1 z"
			fill={ink}
		/>
	</svg>
{:else}
	<svg
		height={h}
		width={h * 4.6}
		viewBox="0 0 138 30"
		role="img"
		aria-label={label}
		class={clase}
		style="display:inline-block;vertical-align:middle"
	>
		<!-- Wordmark geométrico propio «posta» en minúsculas, altura x 20 px. -->
		<g fill={ink}>
			<!-- p: asta + panza -->
			<path d="M6 5 v20 h3.4 v-7.4 h1.8 a6.3 6.3 0 0 0 0-12.6 H6 z M9.4 8.4 h1.6 a2.9 2.9 0 0 1 0 5.8 H9.4 z" />
			<!-- o: anillo -->
			<path
				d="M21.5 11.2 a6.3 6.3 0 1 0 0 12.6 a6.3 6.3 0 0 0 0-12.6 z M27.8 17.5 a2.9 2.9 0 1 1-5.8 0 a2.9 2.9 0 0 1 5.8 0 z"
			/>
			<!-- s: doble curva simplificada -->
			<path
				d="M36.5 14.2 q0-3 5-3 q4.4 0 4.4 2.8 q0 2-3 2.4 l-2.6 0.4 q-1.4 0.2-1.4 1.1 q0 1 2 1 q2.4 0 2.6-1.2 h3.2 q-0.2 3.4-5.8 3.4 q-5 0-5-3.2 q0-2.2 3-2.6 l2.8-0.4 q1.4-0.2 1.4-1 q0-1-1.8-1 q-2 0-2.2 1.1 z"
			/>
			<!-- t: asta + travesaño -->
			<path d="M50.5 5.4 h3.4 v5.8 h3 v3 h-3 v7.2 q0 1.6 1.6 1.6 h1.4 v3 h-2.2 q-4.2 0-4.2-4.6 z" />
			<!-- a: panza + asta derecha -->
			<path
				d="M62.5 17.5 a6.3 6.3 0 1 0 6.3 6.3 v0.4 h3.4 v-13 h-3.4 v1.6 a5.6 5.6 0 0 0-6.3-1.6 z M68.4 14.6 h1.8 v5.8 h-1.8 a2.9 2.9 0 0 1 0-5.8 z"
			/>
		</g>
		<!-- Chinche: círculo brand de 0.26 em, separado 0.12 em de la «a», centrado en altura x. -->
		<circle cx="82" cy="19" r="3.9" fill={pin} />
	</svg>
{/if}
