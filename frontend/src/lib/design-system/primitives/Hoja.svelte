<!--
TYPE: Functional
ROLE: Hoja inferior solo celular con tres alturas
RESPONSIBILITY: Panel bottom-sheet con agarradera 36x4 y alturas 96px/50%/90%
MAIN OPERATION: Apertura como dialog con Esc y clic en scrim para cerrar
-->
<script lang="ts">
	/**
	 * @component Hoja
	 * @description Bottom sheet solo celular: agarradera 36×4, esquinas
	 *              superiores `lg`, fondo `paper-raised` + `scrim`. Tres
	 *              alturas: colapsada 96 px, media 50 %, completa 90 %.
	 */
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import Icon from '$lib/design-system/primitives/Icon.svelte';

	/** Símbolo `AlturaHoja` del componente. */
	export type AlturaHoja = 'colapsada' | 'media' | 'completa';

	type Props = {
		abierta: boolean;
		altura?: AlturaHoja;
		titulo?: string;
		oncerrar?: () => void;
		children: Snippet;
	};

	let { abierta = $bindable(false), altura = 'media', titulo, oncerrar, children }: Props =
		$props();

	const cerrar = () => {
		abierta = false;
		oncerrar?.();
	}
	const alto = $derived(altura === 'colapsada' ? '96px' : altura === 'media' ? '50%' : '90%');
</script>

{#if abierta}
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-hoja sm:hidden"
		role="presentation"
		style="background-color: var(--color-scrim);"
		onclick={(e) => {
			if (e.target === e.currentTarget) cerrar();
		}}
		onkeydown={(e) => {
			if (e.key === 'Escape') cerrar();
		}}
	>
		<div
			role="dialog"
			aria-modal="true"
			aria-label={titulo ?? 'Panel inferior'}
			class="absolute right-0 bottom-0 left-0 overflow-y-auto border-t border-ink-300 bg-paper-raised"
			style="height: {alto}; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"
			transition:fly={{ duration: 220, y: 24 }}
		>
			<div class="flex justify-center pt-2" aria-hidden="true">
				<span
					class="rounded-full bg-ink-300"
					style="width: 36px; height: 4px;"
				></span>
			</div>
			{#if titulo}
				<div class="flex items-center justify-between px-4 py-2">
					<h2 class="font-display text-display-sm font-semibold text-ink-900">{titulo}</h2>
					<button
						type="button"
						class="cursor-pointer p-2 text-ink-600 hover:text-ink-900"
						onclick={cerrar}
						aria-label="Cerrar"
					>
						<Icon name="X" />
					</button>
				</div>
			{/if}
			<div class="px-4 pb-6">
				{@render children()}
			</div>
		</div>
	</div>
{/if}
