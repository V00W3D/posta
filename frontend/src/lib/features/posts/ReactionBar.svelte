<!--
TYPE: Functional
ROLE: Selector discreto de reacciones con emoji (POST-15, solo emojis sin texto)
RESPONSIBILITY: Fila de emojis con conteos agregados y lista de quiénes solo para el autor
MAIN OPERATION: Dibuja un botón por emoji de la lista cerrada y delega el toggle al padre
-->
<script lang="ts">
	/**
	 * @component ReactionBar
	 * @description Selector discreto de reacciones (POST-15): un botón por
	 *              emoji con su conteo agregado (público). Mi reacción se
	 *              marca con `aria-pressed`. La lista de quiénes solo se
	 *              dibuja si el padre la pasa (únicamente cuando soy el autor).
	 */
	import { REACTION_EMOJIS } from '$lib/contracts/reacciones';

	type Props = {
		counts?: Record<string, number>;
		myReacts?: string[];
		reactors?: Record<string, string[]> | null;
		onToggle?: (emoji: string) => void;
	};

	let { counts = {}, myReacts = [], reactors = null, onToggle }: Props = $props();

	// Propósito: solo emojis con actividad o míos se destacan; la fila
	// siempre muestra la lista cerrada completa para poder reaccionar.
	// Si falla el conteo, se muestra 0 sin romper la fila.
	const n = (e: string): number => counts[e] ?? 0;
	const mine = (e: string): boolean => myReacts.includes(e);
	let total = $derived(Object.values(counts).reduce((a, b) => a + (b ?? 0), 0));
</script>

<div class="reacciones" aria-label="Reacciones con emoji">
	{#each REACTION_EMOJIS as emoji (emoji)}
		<button
			type="button"
			class="reaccion {mine(emoji) ? 'es-mia' : ''}"
			aria-pressed={mine(emoji)}
			aria-label={`Reaccionar con ${emoji} (${n(emoji)})`}
			onclick={() => onToggle?.(emoji)}
		><span aria-hidden="true">{emoji}</span><span class="n">{n(emoji)}</span></button>
	{/each}
	{#if total === 0}
		<span class="vacio">Todavía sin reacciones</span>
	{/if}
</div>
{#if reactors && Object.values(reactors).some((nombres) => nombres.length)}
	<ul class="quienes" aria-label="Quiénes reaccionaron (solo visible para vos, autor)">
		{#each Object.entries(reactors) as [emoji, nombres] (emoji)}
			{#if nombres.length}
				<li>{emoji} {nombres.map((u) => `@${u}`).join(', ')}</li>
			{/if}
		{/each}
	</ul>
{/if}

<style>
	.reacciones {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}
	.reaccion {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		min-width: var(--toque-min);
		min-height: var(--toque-min);
		padding: 0.15rem 0.4rem;
		border: 1px solid transparent;
		font-size: var(--font-body);
		line-height: 1;
		cursor: pointer;
		opacity: 0.75;
	}
	.reaccion:hover {
		opacity: 1;
		background: var(--color-ink-100);
	}
	.reaccion.es-mia {
		opacity: 1;
		border-color: currentColor;
		background: var(--color-ink-100);
	}
	.reaccion .n {
		font-size: var(--text-micro);
		color: var(--color-ink-600);
		font-variant-numeric: tabular-nums;
	}
	.vacio {
		font-size: var(--font-caption);
		color: var(--color-ink-600);
		font-style: italic;
	}
	.quienes {
		margin-top: 0.25rem;
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
</style>
