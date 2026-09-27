<script lang="ts">
	/**
	 * @component EmptyState
	 * @description Estado vacío con sello de diario propio, no texto pelado.
	 *
	 * @prop {string} [title='Todavía no hay postas'] - Título.
	 * @prop {string} [subtitle='Sé el primero en publicar algo en tu zona.'] - Bajada.
	 */
	interface Props {
		/** Título del estado vacío. */
		title?: string;
		/** Bajada explicativa. */
		subtitle?: string;
	}

	let {
		title = 'Todavía no hay postas',
		subtitle = 'Sé el primero en publicar algo en tu zona.'
	}: Props = $props();
</script>

<div class="flex flex-col items-center py-20 text-center">
	<svg
		width="64"
		height="64"
		viewBox="0 0 64 64"
		fill="none"
		aria-hidden="true"
		class="mb-4 opacity-60"
	>
		<circle cx="32" cy="32" r="29" stroke="var(--color-ink-300)" stroke-width="1" />
		<circle
			cx="32"
			cy="32"
			r="21"
			stroke="var(--color-ink-300)"
			stroke-width="1"
			stroke-dasharray="2 3"
		/>
		<path
			d="M22 34 L29 41 L43 24"
			stroke="var(--color-brand)"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			fill="none"
		/>
	</svg>
	<p class="mb-1 font-display text-display-sm text-ink-900">{title}</p>
	<p class="text-body text-ink-600">{subtitle}</p>
</div>
