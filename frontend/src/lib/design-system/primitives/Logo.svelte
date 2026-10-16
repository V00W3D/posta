<!--
TYPE: Functional
ROLE: Única fuente de la marca Posta (isotipo: sello con «P»)
RESPONSIBILITY: Mostrar el isotipo como SVG vectorial con la altura pedida
MAIN OPERATION: Dibuja un sello circular con degradé de la paleta y una «P» de trazo
-->
<script lang="ts">
	/**
	 * Props del isotipo.
	 * @property variant - Compatibilidad con llamadas previas.
	 * @property height - Alto y ancho en px (mínimo 16).
	 * @property label - Etiqueta accesible.
	 * @property clase - Clases extra para el SVG.
	 */
	type Props = {
		variant?: 'full' | 'icon_mark' | 'monochrome';
		height?: number;
		label?: string;
		clase?: string;
	};

	let { height = 24, label = 'Posta, inicio', clase = '' }: Props = $props();

	let h = $derived(Math.max(16, height));
	const gradId = `logo-grad-${Math.random().toString(36).slice(2, 8)}`;
</script>

<svg
	viewBox="0 0 48 48"
	width={h}
	height={h}
	role="img"
	aria-label={label}
	class={clase}
	style="display:inline-block;vertical-align:middle"
>
	<defs>
		<linearGradient id={gradId} x1="8" y1="4" x2="42" y2="46" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="var(--color-brand)" />
			<stop offset="1" stop-color="var(--color-brand-glow)" />
		</linearGradient>
	</defs>
	<circle cx="24" cy="24" r="22" fill="url(#{gradId})" />
	<circle cx="24" cy="24" r="21.25" fill="none" stroke="var(--color-on-brand)" stroke-opacity="0.22" stroke-width="1" />
	<path
		d="M18.5 34V14.5h7.2a6.2 6.2 0 0 1 0 12.4H18.5"
		fill="none"
		stroke="var(--color-on-brand)"
		stroke-width="4.2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
