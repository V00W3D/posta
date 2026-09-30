<script lang="ts">
	/**
	 * @component Skeleton
	 * @description Placeholder de carga — un shimmer discreto en vez de un
	 *              pulso genérico, con radios sobrios acordes al resto del
	 *              sistema. Soporta formas: rect, circle, text.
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

	const resolvedHeight = $derived(
		height ?? (variant === 'circle' ? '2.5rem' : variant === 'text' ? '0.9rem' : '8rem')
	);

	const radius = $derived(
		variant === 'circle' ? '50%' : variant === 'text' ? 'var(--radius-xs)' : 'var(--radius-sm)'
	);
</script>

<div
	class="skeleton-shimmer"
	style="width: {width}; height: {resolvedHeight}; border-radius: {radius};"
	aria-hidden="true"
></div>

<style>
	.skeleton-shimmer {
		background: linear-gradient(
			100deg,
			var(--color-ink-200) 30%,
			var(--color-ink-300) 50%,
			var(--color-ink-200) 70%
		);
		background-size: 200% 100%;
		opacity: 0.4;
		animation: shimmer 1.4s ease-in-out infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: 120% 0;
		}
		100% {
			background-position: -20% 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.skeleton-shimmer {
			animation: none;
		}
	}
</style>
