<script lang="ts">
	/**
	 * @component EmptyState
	 * @description Estado vacío con ilustración de línea DIS-18, sin emojis.
	 *
	 * @prop {string} [title='Todavía no hay postas'] - Título.
	 * @prop {string} [subtitle='Sé el primero en publicar algo en tu zona.'] - Bajada.
	 * @prop {string} [ilustracion='papelitos'] - Una de las seis de IlustracionVacio.
	 */
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';

	interface Props {
		/** Título del estado vacío. */
		title?: string;
		/** Bajada explicativa. */
		subtitle?: string;
		/** Ilustración DIS-18 a mostrar. */
		ilustracion?: 'ciudad' | 'papelitos' | 'buzon' | 'campana' | 'marcador' | 'candado';
	}

	let { title = 'Todavía no hay postas', subtitle = 'Sé el primero en publicar algo en tu zona.', ilustracion = 'papelitos' }: Props = $props();
</script>

<div class="flex flex-col items-center py-20 text-center">
	<IlustracionVacio nombre={ilustracion} />
	<p class="mb-1 font-display text-display-sm text-ink-900">{title}</p>
	<p class="text-body text-ink-600">{subtitle}</p>
</div>
