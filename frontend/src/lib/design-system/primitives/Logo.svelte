<!--
TYPE: Functional
ROLE: Única fuente de la marca Posta (isotipo burbuja-P)
RESPONSIBILITY: Mostrar el isotipo oficial como imagen con tamaño pedido
MAIN OPERATION: Renderiza el WebP del isotipo con altura dada y etiqueta accesible
-->
<script lang="ts">
	/**
	 * @component Logo
	 * @description Marca Posta: isotipo burbuja-P (PNG oficial en
	 *              `$lib/assets`). Sin variantes de trazado: el PNG
	 *              ya trae tinta y punto verde.
	 *
	 * @prop {'full'|'icon_mark'|'monochrome'} variant - Se acepta por
	 *   compatibilidad; no cambia el dibujo.
	 * @prop {number} height - Altura en px (mínimo 16).
	 * @prop {string} label - Nombre accesible; por defecto «Posta, inicio».
	 */
	import logoWebp from '$lib/assets/posta-logo.webp';

	type Props = {
		variant?: 'full' | 'icon_mark' | 'monochrome';
		height?: number;
		label?: string;
		clase?: string;
	};

	let { height = 24, label = 'Posta, inicio', clase = '' }: Props = $props();

	// Propósito: respeta el mínimo de 16 px; si piden menos, se fija en 16.
	let h = $derived(Math.max(16, height));
</script>

<img
	src={logoWebp}
	alt={label}
	width={h}
	height={h}
	class={clase}
	style="display:inline-block;vertical-align:middle;aspect-ratio:1;object-fit:contain"
/>
