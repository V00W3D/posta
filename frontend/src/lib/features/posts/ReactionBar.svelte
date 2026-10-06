<!--
TYPE: Functional
ROLE: Botón de reacciones dentro del post con press-and-hold y modal completo (POST-19)
RESPONSIBILITY: Disparador icono-only, popup hacia arriba con 5 frecuentes + «más» y modal con la lista cerrada
MAIN OPERATION: Abre popup (click, hold 400ms o teclado) y delega el toggle de cada emoji al padre
-->
<script lang="ts">
	/**
	 * @component ReactionBar
	 * @description Selector compacto de reacciones (POST-19): vive DENTRO
	 *              de la tarjeta PostNote abajo-izquierda. Disparador
	 *              icono-only (Plus, o mi emoji si reaccioné) con conteo
	 *              discreto. Click o press-and-hold (400ms, mouse y táctil)
	 *              abre el popup hacia arriba; soltar sobre un emoji
	 *              reacciona con ese, soltar fuera cierra. «Más» abre el
	 *              modal con los 10. Teclado: Enter/Espacio abre, flechas
	 *              eligen, Escape cierra. Sin sesión, el padre invita a entrar.
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { REACTION_EMOJIS, isReactionEmoji } from '$lib/contracts/reacciones';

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
	const HOLD_MS = 400;
	let open = $state(false);
	let showAll = $state(false);
	let emojiLibre = $state('');
	let emojiError = $state('');
	let triggerEl = $state<HTMLElement | null>(null);
	let holdTimer = $state<ReturnType<typeof setTimeout> | null>(null);
	let holding = $state(false);
	let suppressClick = $state(false);
	let suppressOptionClick = $state(false);
	let hoverEmoji = $state<string | null>(null);

	const n = (e: string): number => counts[e] ?? 0;
	const mine = (e: string): boolean => myReacts.includes(e);
	let total = $derived(Object.values(counts).reduce((a, b) => a + (b ?? 0), 0));
	let myFirst = $derived(myReacts[0] ?? null);

	// Propósito: abrir el popup anclado sobre el disparador (hacia arriba
	// con CSS puro, sin medir: el fixed medido se rompe con la contención
	// paint de content-visibility de los ancestros). Efecto: siempre arriba.
	const openPopup = (): void => {
		open = true;
	};
	// Propósito: abrir/cerrar el popup devolviendo el foco al disparador;
	// Escape cierra sin reaccionar. Efecto: el foco queda gestionado.
	const toggle = (): void => {
		if (open) {
			open = false;
			triggerEl?.focus();
		} else openPopup();
	};
	const closePopup = (): void => {
		open = false;
		hoverEmoji = null;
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

	// Propósito: press-and-hold (mouse y táctil): 400ms abren el popup y
	// el deslizamiento elige; soltar fuera cierra sin reaccionar.
	// Si el hold no llega al umbral, el click simple abre el popup.
	// Efecto: una sola reacción o ninguna; el timer siempre se limpia.
	const clearHold = (): void => {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	};
	const onPressStart = (e: PointerEvent): void => {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		clearHold();
		hoverEmoji = null;
		suppressOptionClick = false;
		holdTimer = setTimeout(() => {
			holdTimer = null;
			holding = true;
			openPopup();
		}, HOLD_MS);
	};
	const onPressMove = (e: PointerEvent): void => {
		if (!holding || !open) return;
		const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-emoji]');
		hoverEmoji = hit?.getAttribute('data-emoji') ?? null;
	};
	const onPressEnd = (): void => {
		const wasHolding = holding;
		clearHold();
		holding = false;
		if (!wasHolding) return;
		// El hold consumió el gesto: el click que sigue no alterna.
		suppressClick = true;
		const picked = hoverEmoji;
		if (open && picked) {
			// El pointerup sobre la opción dispara su click justo después:
			// se ignora una vez para no reaccionar dos veces (toggle doble).
			suppressOptionClick = true;
			if (picked === 'mas') openModal();
			else choose(picked);
		} else closePopup();
		triggerEl?.focus();
	};
	const onOptionClick = (emoji: string): void => {
		if (suppressOptionClick) {
			suppressOptionClick = false;
			return;
		}
		choose(emoji);
	};
	const onMoreClick = (): void => {
		if (suppressOptionClick) {
			suppressOptionClick = false;
			return;
		}
		openModal();
	};
	const onTriggerClick = (): void => {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		toggle();
	};

	// Propósito: flechas eligen opción dentro del popup (accesibilidad).
	// Efecto: el foco rota entre las opciones sin salir del popup.
	const onPopupKey = (e: KeyboardEvent): void => {
		onKey(e);
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		e.preventDefault();
		const group = e.currentTarget;
		if (!(group instanceof HTMLElement)) return;
		const options = [...group.querySelectorAll('button')];
		const at = options.indexOf(document.activeElement as HTMLButtonElement);
		const next =
			e.key === 'ArrowRight'
				? (at + 1) % options.length
				: (at - 1 + options.length) % options.length;
		options[next]?.focus();
	};
</script>

<!-- El deslizamiento del hold sale del botón: se escucha en la ventana. -->
<svelte:window onpointermove={onPressMove} onpointerup={onPressEnd} />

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
		onclick={onTriggerClick}
		onkeydown={onKey}
		onpointerdown={onPressStart}
		onpointercancel={() => {
			clearHold();
			holding = false;
			closePopup();
		}}
		oncontextmenu={(e) => {
			e.preventDefault();
		}}
	>
		<Icon name="Plus" tamano={16} decorativo />
	</button>
	{#if open}
		<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events -->
		<div class="telon" onclick={closePopup} role="presentation"></div>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="popup"
			role="group"
			aria-label="Elegir reacción"
			onkeydown={onPopupKey}
			tabindex="-1"
		>
			{#each POPUP_EMOJIS as emoji (emoji)}
				<button
					type="button"
					class="opcion {mine(emoji) ? 'es-mia' : ''} {hoverEmoji === emoji ? 'apuntada' : ''}"
					data-emoji={emoji}
					aria-pressed={mine(emoji)}
					aria-label={`Reaccionar con ${emoji} (${n(emoji)})`}
					onclick={() => onOptionClick(emoji)}
					><span aria-hidden="true">{emoji}</span><span class="n">{n(emoji)}</span></button
				>
			{/each}
			<button
				type="button"
				class="opcion mas {hoverEmoji === 'mas' ? 'apuntada' : ''}"
				data-emoji="mas"
				aria-label="Más reacciones"
				onclick={onMoreClick}><Icon name="Plus" tamano={16} decorativo /></button
			>
		</div>
	{/if}
</div>
{#if total === 0 && !open}
	<span class="vacio">Todavía sin reacciones</span>
{/if}
{#if counts && Object.entries(counts).some(([, c]) => (c ?? 0) > 0)}
	<span class="circulos" role="group" aria-label="Reacciones recibidas">
		{#each Object.entries(counts) as [emoji, c] (emoji)}
			{#if (c ?? 0) > 0}
				<button
					type="button"
					class="circulo {mine(emoji) ? 'es-mio' : ''}"
					aria-pressed={mine(emoji)}
					aria-label={`${emoji} por ${(reactors?.[emoji] ?? []).join(', ') || 'nadie'}. ${mine(emoji) ? 'Toca para quitarla' : 'Toca para sumarte'}`}
					title={(reactors?.[emoji] ?? []).map((u) => `@${u}`).join(', ')}
					onclick={() => onToggle?.(emoji)}
				><span aria-hidden="true">{emoji}</span><span class="n">{c}</span></button>
			{/if}
		{/each}
		<span class="total-circulos">{Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}</span>
	</span>
{/if}
<Modal bind:open={showAll} title="Elegí tu reacción">
	<form
		class="mb-3 flex items-center gap-2"
		onsubmit={(e) => {
			e.preventDefault();
			const v = emojiLibre.trim();
			if (!isReactionEmoji(v)) {
				emojiError = 'Tiene que ser un único emoji';
				return;
			}
			emojiError = '';
			emojiLibre = '';
			choose(v);
		}}
	>
		<label class="sr-only" for="emoji-libre">Cualquier emoji</label>
		<input
			id="emoji-libre"
			class="min-h-[44px] w-20 border border-ink-300 bg-paper px-2 py-1 text-center text-body text-ink-900"
			bind:value={emojiLibre}
			placeholder="😎"
			maxlength={8}
			aria-describedby={emojiError ? 'emoji-error' : undefined}
		/>
		<Button variant="brand" size="sm" type="submit">Usar</Button>
		{#if emojiError}<span id="emoji-error" class="text-caption text-danger" role="alert">{emojiError}</span>{/if}
	</form>
	<div class="modal-lista" role="group" aria-label="Reacciones rápidas">
		{#each REACTION_EMOJIS as emoji (emoji)}
			<button
				type="button"
				class="opcion {mine(emoji) ? 'es-mia' : ''}"
				aria-pressed={mine(emoji)}
				aria-label={`Reaccionar con ${emoji} (${n(emoji)})`}
				onclick={() => choose(emoji)}
				><span aria-hidden="true">{emoji}</span><span class="n">{n(emoji)}</span></button
			>
		{/each}
	</div>
</Modal>

<style>
	.reacciones {
		position: relative;
		display: inline-flex;
	}
	.circulos {
		display: inline-flex;
		align-items: center;
		margin-left: 0.4rem;
	}
	.circulo {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		margin-left: -6px;
		font-size: 12px;
		border: 2px solid var(--color-paper-raised);
		border-radius: 999px;
		background: var(--color-paper);
		line-height: 1;
	}
	.circulo:first-child {
		margin-left: 0;
	}
	.circulo.es-mio {
		background: var(--color-ink-100);
	}
	.circulo .n {
		display: none;
	}
	.total-circulos {
		margin-left: 0.35rem;
		font-size: 0.8rem;
		color: var(--color-ink-700);
	}
	.disparador {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 28px;
		min-height: 28px;
		padding: 0;
		border: none;
		background: transparent;
		font-size: var(--font-body);
		line-height: 1;
		cursor: pointer;
		color: var(--color-ink-800);
		/* El hold largo no selecciona ni llama al menú táctil. */
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: none;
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
		z-index: var(--z-menu);
		background: transparent;
	}
	.popup {
		position: absolute;
		bottom: calc(100% + 0.4rem);
		left: 0;
		z-index: var(--z-menu);
		display: flex;
		align-items: center;
		gap: 0.15rem;
		padding: 0.3rem;
		border: none;
		background: transparent;
		box-shadow: var(--shadow-md);
	}
	.opcion {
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
	.opcion.apuntada {
		opacity: 1;
		background: var(--color-ink-100);
		outline: 2px solid var(--color-ink-900);
		outline-offset: 1px;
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
