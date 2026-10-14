<!--
TYPE: Functional
ROLE: Fila inferior de PostNote (reacciones, respuesta y conteos).
RESPONSIBILITY: ReactionBar + estado de adhesión + conteos discretos.
MAIN OPERATION: Ninguna propia; toggles y navegación salen por callbacks.
-->
<script lang="ts">
	import ReactionBar from '$lib/features/posts/ReactionBar.svelte';
	import ConfirmAttendance from '$lib/features/posts/ConfirmAttendance.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { Post } from '$lib/domain/post';
	import type {ReactionProps} from '$lib/features/posts/reaction-props';

	type Props = {
		post: Post;
		size?: 'mini' | 'tarjeta' | 'completo';
		counts?: Record<string, number>;
		myResponses?: string[];
		verbLabels?: (t: string) => string;
		isMine?: boolean;
		onComentarios?: () => void;
		/** Mercado: abre el MD con el vendedor (no hay comentarios públicos). */
		onCharlar?: () => void;
	} & ReactionProps;

	let {
		post,
		size = 'tarjeta',
		counts = {},
		myResponses = [],
		verbLabels = (t: string) => t,
		isMine = false,
		reactionCounts,
		reactionMine = [],
		reactionReactors = null,
		reactionPostId = null,
		onToggleReaction,
		onComentarios,
		onCharlar
	}: Props = $props();

	const esMercado = $derived(post.canal === 'mercado');
	const isEvent = $derived(post.canal === 'eventos');

	const parar = (e: Event): void => {
		e.stopPropagation();
	};
</script>

			{#if size !== 'mini'}
				<!-- BI respuesta discreta (UI-54) + BD conteos (el autor vive en la cabecera, UI-53). -->
				<div class="fila-abajo">
					{#if onToggleReaction}
						<ReactionBar
							postId={reactionPostId ?? post.id}
							counts={reactionCounts ?? {}}
							myReacts={reactionMine}
							reactors={reactionReactors}
							onToggle={(e) => onToggleReaction?.(e)}
						/>
					{/if}
					{#key myResponses.join(',')}
						{#if post.resolved}
							<!-- Estado honesto: resuelta/vendida → sin acción, con motivo. -->
							<span class="respuesta-discreta esta-off" title="Esta publicación ya está resuelta"
								>Resuelta</span
							>
						{:else if myResponses.length}
							<span
								class="respuesta-discreta"
								title="Ya adheriste con {verbLabels(myResponses[0] ?? '')}"
								>· {verbLabels(myResponses[0] ?? '')}</span
							>
						{/if}
					{/key}
					{#key Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}
						<p class="bd-conteos">
						{#if esMercado}
							{#if onCharlar && !isMine && !post.resolved}
								<button type="button" class="bd-conteo como-boton" onclick={(e) => { parar(e); onCharlar?.(); }}><Icon name="MessageCircle" /> Charlar con @{post.author_username}</button>
							{/if}
						{:else if isEvent}
							{#if !isMine && !post.resolved && !(post.fecha_evento && new Date(post.fecha_evento).getTime() < Date.now())}
								<ConfirmAttendance {post} />
							{/if}
						{:else if onComentarios}
							<button type="button" class="bd-conteo como-boton" aria-label="Ir a los comentarios ({post.n_mensajes ?? 0})" onclick={(e) => { parar(e); onComentarios?.(); }}><Icon name="MessageCircle" /> {post.n_mensajes ?? 0}</button>
						{:else}
							<span class="bd-conteo" title="Comentarios"><Icon name="MessageCircle" /> {post.n_mensajes ?? 0}</span>
						{/if}
							{#if Object.values(counts).reduce((a, b) => a + (b ?? 0), 0) > 0}<span class="bd-conteo" title="Adhesiones"
								><Icon name="HandHeart" /> {Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}</span
							>{/if}
							{#if isMine && (post.n_guardados ?? 0) > 0}<span class="bd-conteo" title="Guardados"
								><Icon name="Bookmark" /> {post.n_guardados}</span
							>{/if}
						</p>
					{/key}
				</div>
			{/if}

<style>
	.respuesta-discreta {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
	.esta-off {
		font-style: italic;
	}
	.fila-abajo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}
	.bd-conteos {
		margin-left: auto;
		display: flex;
		gap: 0.75rem;
		font-size: var(--text-micro);
		color: var(--color-ink-600);
		font-variant-numeric: tabular-nums;
	}
	.bd-conteo {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	.bd-conteo.como-boton {
		border: 0;
		background: none;
		padding: 0.25rem;
		font: inherit;
		color: inherit;
		cursor: pointer;
		min-width: var(--toque-min);
		min-height: var(--toque-min);
		justify-content: center;
	}
	.bd-conteo.como-boton:hover {
		color: var(--color-ink-900);
	}</style>
