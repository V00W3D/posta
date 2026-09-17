<script lang="ts">
	/**
	 * @component Skeleton
	 * @description Placeholder de carga con animación — reemplaza spinners
	 *              aislados por siluetas que comunican mejor la estructura
	 *              que va a aparecer. Soporta formas: rect, circle, text.
	 *
	 * @prop {'rect' | 'circle' | 'text'} [variant='rect'] - Forma del skeleton.
	 * @prop {string} [width] - Ancho CSS (ej. '100%', '200px').
	 * @prop {string} [height] - Alto CSS (ej. '20px', '8rem').
	 */

	interface Props {
		variant?: 'rect' | 'circle' | 'text';
		width?: string;
		height?: string;
	}

	let { variant = 'rect', width = '100%', height }: Props = $props();

	const base = 'animate-pulse rounded-[var(--radius-sm)] bg-ink-300/40';

	const resolvedHeight = $derived(
		height ?? (variant === 'circle' ? '2.5rem' : variant === 'text' ? '1rem' : '8rem')
	);

	const radius = $derived(
		variant === 'circle' ? '50%' : variant === 'text' ? '4px' : 'var(--radius-sm)'
	);
</script>

<div
	class={base}
	style="width: {width}; height: {resolvedHeight}; border-radius: {radius};"
	aria-hidden="true"
></div>
