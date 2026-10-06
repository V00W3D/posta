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
	import { REACTION_EMOJIS } from '$lib/contracts/reacciones';
	import { EMOJI_CATEGORIES } from '$lib/contracts/all-emojis';
	import { reactionsApi } from '$lib/features/posts/api';
	import { session } from '$lib/stores/session.svelte';

	type Props = {
		postId?: string | null;
		loadDetail?: ((id: string) => Promise<{ reactors?: Record<string, { username: string; created_at: string }[]> | null }>) | null;
		counts?: Record<string, number>;
		myReacts?: string[];
		reactors?: Record<string, { username: string; created_at: string }[]> | null;
		onToggle?: (emoji: string) => void;
	};

	let { postId = null, loadDetail = null, counts = {}, myReacts = [], reactors = null, onToggle }: Props = $props();

	// Propósito: el popup muestra una sola regla simple — los 5 primeros de
	// la lista cerrada (frecuencia global fija, orden canónico del contrato).
	// Si falla el conteo, se muestra 0 sin romper el botón.
	const POPUP_EMOJIS = REACTION_EMOJIS.slice(0, 5);
	const HOLD_MS = 400;
	let open = $state(false);
	let showAll = $state(false);
	let category = $state(EMOJI_CATEGORIES[0].id);
	const currentCategory = $derived(
		EMOJI_CATEGORIES.find((c) => c.id === category) ?? EMOJI_CATEGORIES[0]
	);
	const MAX_CIRCULOS = 5;
	let detailOpen = $state(false);
	let detail = $state<Record<string, { username: string; created_at: string }[]> | null>(null);
	let privateDetail = $state(false);
	const emojisConteo = $derived(Object.entries(counts).filter(([, c]) => (c ?? 0) > 0));
	const visible = $derived(emojisConteo.slice(0, MAX_CIRCULOS));
	const rest = $derived(emojisConteo.length - visible.length);
	const fmtDate = (iso: string): string => {
		const f = new Date(iso);
		if (Number.isNaN(f.getTime())) return iso;
		const p = (x: number, n = 2): string => String(x).padStart(n, '0');
		return `${p(f.getDate())}/${p(f.getMonth() + 1)}/${f.getFullYear()} - ${p(f.getHours())}:${p(f.getMinutes())}:${p(f.getSeconds())}.${String(f.getMilliseconds()).padStart(3, '0')}`;
	};
	const openDetail = async (): Promise<void> => {
		detailOpen = true;
		privateDetail = false;
		if (reactors) {
			detail = reactors;
			return;
		}
		detail = null;
		if (!postId) return;
		try {
			const r = loadDetail ? await loadDetail(postId) : await reactionsApi.reactors(postId);
			detail = r.reactors ?? null;
		} catch {
			privateDetail = true;
		}
	};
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
		category = EMOJI_CATEGORIES[0].id;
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
		<div class="telon" data-freno onclick={closePopup} role="presentation"></div>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="popup"
			data-freno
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
{#if emojisConteo.length > 0}
	<span class="circulos" role="group" aria-label="Reacciones recibidas">
		{#each visible as [emoji, c] (emoji)}
			<button
				type="button"
				class="circulo {mine(emoji) ? 'es-mio' : ''}"
				aria-pressed={mine(emoji)}
				aria-label={`${emoji}: ${c ?? 0}. ${mine(emoji) ? 'Toca para quitarla' : 'Toca para sumarte'}`}
				onclick={() => onToggle?.(emoji)}
			><span aria-hidden="true">{emoji}</span>{#if (c ?? 0) > 1}<span class="n">{c}</span>{/if}</button>
		{/each}
		{#if rest > 0}
			<button type="button" class="circulo mas" aria-label="Ver las {emojisConteo.length} reacciones" onclick={() => void openDetail()}>…</button>
		{/if}
		<button type="button" class="total-circulos" aria-label="Ver detail de reacciones" onclick={() => void openDetail()}>{total}</button>
	</span>
{/if}
<Modal bind:open={detailOpen} title="Reacciones">
	{#if detail}
		<ul class="detail-list">
			{#each Object.entries(detail) as [emoji, filas] (emoji)}
				<li class="detail-group">
					<p class="detail-head"><span aria-hidden="true">{emoji}</span> {filas.length} {filas.length === 1 ? 'reacción' : 'reacciones'}</p>
					<ul>
						{#each filas as f}
							{@const esMia = f.username !== '' && f.username === session.getUsername()}
							<li class="detail-row {esMia ? 'es-mia' : ''}">
								{#if esMia}
									<span class="detail-who yo">Tú</span>
								{:else if f.username}
									<span class="detail-who">@{f.username}</span>
								{:else}
									<span class="detail-who anon">cuenta privada</span>
								{/if}
								<span class="detail-date">{fmtDate(f.created_at)}</span>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	{:else if privateDetail}
		<ul class="detail-list">
			{#each emojisConteo as [emoji, c] (emoji)}
				<li class="detail-group">
					<p class="detail-head"><span aria-hidden="true">{emoji}</span> {c ?? 0} {(c ?? 0) === 1 ? 'reacción' : 'reacciones'}</p>
					<p class="detail-who anon">Solo el autor ve quién reaccionó.</p>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-body text-ink-600">Cargando…</p>
	{/if}
</Modal>
<Modal bind:open={showAll} title="Elegí tu reacción">
	<div class="categorias" role="tablist" aria-label="Categorías de emojis">
		{#each EMOJI_CATEGORIES as cat (cat.id)}
			<button
				type="button"
				role="tab"
				aria-selected={cat.id === category}
				aria-label={cat.nombre}
				title={cat.nombre}
				class="cat {cat.id === category ? 'activa' : ''}"
				onclick={() => (category = cat.id)}
			><span aria-hidden="true">{cat.icon}</span></button>
		{/each}
	</div>
	<p class="mb-2 text-caption text-ink-600">{currentCategory.nombre} · {currentCategory.emojis.length} emojis</p>
	<div class="rejilla" role="tabpanel" aria-label={currentCategory.nombre}>
		{#each currentCategory.emojis as emoji (emoji)}
			<button
				type="button"
				class="opcion"
				aria-label={`Reaccionar con ${emoji}`}
				onclick={() => choose(emoji)}
			><span aria-hidden="true">{emoji}</span></button>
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
		width: auto;
		min-width: 24px;
		height: 24px;
		margin-left: -6px;
		padding: 0 3px;
		font-size: 12px;
		border: 2px solid var(--color-paper-raised);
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
		margin-left: 0.15rem;
		font-size: 0.75rem;
		color: var(--color-ink-700);
	}
	.total-circulos {
		margin-left: 0.35rem;
		border: none;
		background: transparent;
		padding: 0;
		font-size: 0.8rem;
		color: var(--color-ink-700);
		cursor: pointer;
	}
	.circulo.mas {
		font-size: 0.8rem;
		color: var(--color-ink-700);
	}
	.detail-list {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.detail-head {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--font-body);
		font-weight: 600;
		color: var(--color-ink-900);
	}
	.detail-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.75rem;
		padding: 0.3rem 0;
		border-top: 1px solid var(--color-ink-200);
		font-size: var(--font-caption);
	}
	.detail-date {
		font-variant-numeric: tabular-nums;
		color: var(--color-ink-700);
	}
	.detail-who {
		font-weight: 600;
		color: var(--color-ink-900);
	}
	.detail-row.es-mia {
		background: var(--color-ink-100);
		margin: 0 -0.5rem;
		padding-left: 0.5rem;
		padding-right: 0.5rem;
	}
	.detail-who.yo {
		color: var(--color-brand);
	}
	.detail-who.anon {
		font-weight: 400;
		font-style: italic;
		color: var(--color-ink-600);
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
		gap: 0;
		padding: 0.35rem 0.5rem;
		border: none;
		background: var(--color-paper-raised);
		box-shadow: var(--shadow-md);
	}
	.opcion {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: none;
		background: transparent;
		font-size: 1.625rem;
		line-height: 1;
		cursor: pointer;
		transition: transform 120ms ease-out, background 120ms ease-out;
	}
	.opcion:hover {
		background: var(--color-ink-100);
		transform: scale(1.35);
	}
	.opcion:focus-visible {
		outline: 2px solid var(--color-ink-900);
		outline-offset: 1px;
	}
	.opcion.es-mia {
		background: var(--color-ink-100);
	}
	.opcion.apuntada {
		opacity: 1;
		background: var(--color-ink-100);
		outline: 2px solid var(--color-ink-900);
		outline-offset: 1px;
	}
	.opcion .n {
		display: none;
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
	.rejilla {
		display: grid;
		grid-template-columns: repeat(8, 1fr);
		gap: 0.1rem;
		max-height: 40vh;
		overflow-y: auto;
	}
	.rejilla .opcion {
		width: 100%;
		aspect-ratio: 1;
		height: auto;
	}
	.categorias {
		display: flex;
		gap: 0.15rem;
		margin-bottom: 0.5rem;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid var(--color-ink-200);
		overflow-x: auto;
	}
	.cat {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 40px;
		height: 40px;
		padding: 0 0.35rem;
		border: none;
		background: transparent;
		font-size: 1.3125rem;
		line-height: 1;
		cursor: pointer;
		opacity: 0.55;
	}
	.cat:hover {
		background: var(--color-ink-100);
		opacity: 1;
	}
	.cat.activa {
		background: var(--color-ink-100);
		opacity: 1;
		outline: 2px solid var(--color-ink-900);
		outline-offset: -2px;
	}
	.cat:focus-visible {
		outline: 2px solid var(--color-ink-900);
		outline-offset: 1px;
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
