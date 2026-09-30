<!--
TYPE: Functional
ROLE: Verbos de adhesión de la tarjeta del feed
RESPONSIBILITY: Botones de adhesión + resolver/comentar
MAIN OPERATION: Renderiza un toggle por verbo con aria-pressed
-->
<script lang="ts">
	/**
	 * @component FeedCardVerbos
	 * @description Fila de verbos de la categoría (hasta 2 + resolver):
	 *              altura 32, secundarios; el elegido va `brand` con tilde.
	 */
	interface Props {
		verbos: readonly string[];
		esMia: boolean;
		resuelta: boolean;
		resolverLabel: string;
		tiene: (t: string) => boolean;
		n: (t: string) => number;
		etiqueta: (t: string) => string;
		actuando: string | null;
		ontoggle: (t: string) => void;
		onofrecer: () => void;
		onchat: () => void;
		onresolver: () => void;
	}

	let {
		verbos,
		esMia,
		resuelta,
		resolverLabel,
		tiene,
		n,
		etiqueta,
		actuando,
		ontoggle,
		onofrecer,
		onchat,
		onresolver
	}: Props = $props();
	const cls =
		'min-h-8 cursor-pointer rounded-md border border-ink-300 px-3 text-body font-semibold text-ink-700 hover:text-ink-900';
</script>

<div class="mt-1 flex flex-wrap items-center gap-2 border-t border-ink-200 pt-1">
	{#each verbos as verbo}
		{#if verbo === 'preguntar'}
			<button type="button" class={cls} onclick={onchat}>{etiqueta(verbo)}</button>
		{:else if verbo === 'ofrecer'}
			<button
				type="button"
				class={cls}
				style={tiene('ofrecer') ? 'background: var(--color-brand); color: var(--color-on-brand); border-color: transparent;' : ''}
				aria-pressed={tiene('ofrecer') ? 'true' : 'false'}
				disabled={actuando === 'ofrecer'}
				onclick={onofrecer}
			>
				{tiene('ofrecer') ? `✓ Ofrecido (${n('ofrecer')})` : etiqueta(verbo)}
			</button>
		{:else}
			<button
				type="button"
				class={cls}
				style={tiene(verbo) ? 'background: var(--color-brand); color: var(--color-on-brand); border-color: transparent;' : ''}
				aria-pressed={tiene(verbo) ? 'true' : 'false'}
				disabled={actuando === verbo}
				onclick={() => ontoggle(verbo)}
			>
				{tiene(verbo) ? `✓ ${etiqueta(verbo)} (${n(verbo)})` : etiqueta(verbo)}
			</button>
		{/if}
	{/each}
	{#if verbos.length === 0}
		<button type="button" class={cls} onclick={onchat}>Comentar</button>
	{/if}
	{#if esMia && !resuelta}
		<button type="button" class={cls} onclick={onresolver}>
			{resolverLabel}
		</button>
	{/if}
</div>
