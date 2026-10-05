<!--
TYPE: Functional
ROLE: Botón discreto de reacciones con popup hacia arriba y modal completo (POST-17)
RESPONSIBILITY: Disparador compacto, popup con 5 frecuentes + «más» y modal con la lista cerrada
MAIN OPERATION: Abre popup/modal y delega el toggle de cada emoji al padre
-->
<script lang="ts">
	/**
	 * @component ReactionBar
	 * @description Selector compacto de reacciones (POST-17): un botón
	 *              discreto con el total (o mi emoji). El popup muestra los
	 *              5 primeros de la lista cerrada + «más»; el modal, los 10.
	 *              Los conteos agregados y quiénes (solo autor) se conservan.
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { REACTION_EMOJIS } from '$lib/contracts/reacciones';

	type Props = {
		counts?: Record<string, number>;
		myReacts?: string[];
		reactors?: Record<string, string[]> | null;
		onToggle?: (emoji: string) => void;
	};

	let { counts = {}, myReacts = [], reactors = null, onToggle }: Props = $props();

	// Propósito: el popup muestra una sola regla simple — los 5 primeros de
	// la lista cerrada (frecuencia global fija, orden canónico del contrato).
	// Si falla el conteo, se muestra 0 sin romper el botón.
	const POPUP_EMOJIS = REACTION_EMOJIS.slice(0, 5);
	let open = $state(false);
	let showAll = $state(false);
	let triggerEl = $state<HTMLElement | null>(null);
	let popupXY = $state({ x: 0, y: 0 });

	const n = (e: string): number => counts[e] ?? 0;
	const mine = (e: string): boolean => myReacts.includes(e);
	let total = $derived(Object.values(counts).reduce((a, b) => a + (b ?? 0), 0));
	let myFirst = $derived(myReacts[0] ?? null);

	// Propósito: abrir/cerrar el popup devolviendo el foco al disparador;
	// Escape cierra sin reaccionar. Efecto: el foco queda gestionado.
	const toggle = (): void => {
		open = !open;
		if (open && triggerEl) {
			const r = triggerEl.getBoundingClientRect();
			popupXY = { x: Math.max(8, r.left), y: Math.max(8, r.top) };
		}
		if (!open) triggerEl?.focus();
	};
	const closePopup = (): void => {
		open = false;
	};
	const choose = (emoji: string): void => {
		closePopup();
		showAll = false;
		onToggle?.(emoji);
	};
	const openModal = (): void => {
		closePopup();
		showAll = true;
	};
	const onKey = (e: KeyboardEvent): void => {
		if (e.key === 'Escape') {
			e.preventDefault();
			closePopup();
			triggerEl?.focus();
		}
	};
</script>

<div class="reacciones" aria-label="Reacciones con emoji">
	<button
		type="button"
		bind:this={triggerEl}
		class="disparador"
		aria-haspopup="true"
		aria-expanded={open}
		aria-label={myFirst
			? `Mi reacción ${myFirst}, ${total} en total. Elegir reacción`
			: `Reaccionar (${total})`}
		onclick={toggle}
		onkeydown={onKey}
	>
		{#if myFirst}
			<span aria-hidden="true">{myFirst}</span>
		{:else}
			<Icon name="HandHeart" tamano={16} decorativo />
		{/if}
		<span class="n">{total}</span>
	</button>
	{#if open}
		<!-- svelte-ignore a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions a11y_click_events_have_key_events -->
		<div class="telon" onclick={closePopup} role="presentation">
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<div
				class="popup"
				role="group"
				aria-label="Elegir reacción"
				onkeydown={onKey}
				tabindex="-1"
				style="left: {popupXY.x}px; top: {popupXY.y}px;"
			>
				{#each POPUP_EMOJIS as emoji (emoji)}
					<button
						type="button"
						class="opcion {mine(emoji) ? 'es-mia' : ''}"
						aria-pressed={mine(emoji)}
						aria-label={`Reaccionar con ${emoji} (${n(emoji)})`}
						onclick={() => choose(emoji)}
					><span aria-hidden="true">{emoji}</span><span class="n">{n(emoji)}</span></button>
				{/each}
				<button
					type="button"
					class="opcion mas"
					aria-label="Más reacciones"
					onclick={openModal}
				><Icon name="Plus" tamano={16} decorativo /></button>
			</div>
		</div>
	{/if}
</div>
{#if total === 0 && !open}
	<span class="vacio">Todavía sin reacciones</span>
{/if}
{#if reactors && Object.values(reactors).some((nombres) => nombres.length)}
	<ul class="quienes" aria-label="Quiénes reaccionaron (solo visible para vos, autor)">
		{#each Object.entries(reactors) as [emoji, nombres] (emoji)}
			{#if nombres.length}
				<li>{emoji} {nombres.map((u) => `@${u}`).join(', ')}</li>
			{/if}
		{/each}
	</ul>
{/if}
<Modal bind:open={showAll} title="Elegí tu reacción">
	<div class="modal-lista" role="group" aria-label="Todas las reacciones">
		{#each REACTION_EMOJIS as emoji (emoji)}
			<button
				type="button"
				class="opcion {mine(emoji) ? 'es-mia' : ''}"
				aria-pressed={mine(emoji)}
				aria-label={`Reaccionar con ${emoji} (${n(emoji)})`}
				onclick={() => choose(emoji)}
			><span aria-hidden="true">{emoji}</span><span class="n">{n(emoji)}</span></button>
		{/each}
	</div>
</Modal>

<style>
	.reacciones {
		position: relative;
		display: inline-flex;
	}
	.disparador {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-width: var(--toque-min);
		min-height: var(--toque-min);
		padding: 0.15rem 0.5rem;
		border: 1px solid var(--color-ink-300);
		border-radius: 0;
		background: var(--color-paper-raised);
		font-size: var(--font-body);
		line-height: 1;
		cursor: pointer;
		color: var(--color-ink-800);
	}
	.disparador:hover {
		background: var(--color-ink-100);
	}
	.disparador:focus-visible {
		outline: 2px solid var(--color-ink-900);
		outline-offset: 2px;
	}
	.disparador .n {
		font-size: var(--text-micro);
		color: var(--color-ink-600);
		font-variant-numeric: tabular-nums;
	}
	.telon {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: transparent;
	}
	.popup {
		position: fixed;
		transform: translateY(calc(-100% - 0.4rem));
		display: flex;
		align-items: center;
		gap: 0.15rem;
		padding: 0.3rem;
		border: 1px solid var(--color-ink-300);
		border-radius: 0;
		background: var(--color-paper-raised);
		box-shadow: 0 -2px 8px rgb(0 0 0 / 0.12);
	}
	.opcion {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		min-width: var(--toque-min);
		min-height: var(--toque-min);
		padding: 0.15rem 0.4rem;
		border: 1px solid transparent;
		border-radius: 0;
		font-size: var(--font-body);
		line-height: 1;
		cursor: pointer;
		opacity: 0.8;
		background: transparent;
		color: inherit;
	}
	.opcion:hover {
		opacity: 1;
		background: var(--color-ink-100);
	}
	.opcion:focus-visible {
		outline: 2px solid var(--color-ink-900);
		outline-offset: 1px;
	}
	.opcion.es-mia {
		opacity: 1;
		border-color: currentColor;
		background: var(--color-ink-100);
	}
	.opcion .n {
		font-size: var(--text-micro);
		color: var(--color-ink-600);
		font-variant-numeric: tabular-nums;
	}
	.opcion.mas {
		border-color: var(--color-ink-300);
		opacity: 1;
	}
	.modal-lista {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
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
