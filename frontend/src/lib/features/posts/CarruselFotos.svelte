<!--
TYPE: Functional
ROLE: Carrusel de fotos de la posta en modal panorámico.
RESPONSIBILITY: Foto grande + tira de miniaturas a la izquierda, posta con
pestañas Post/Comentarios a la derecha. Flechas, teclado y swipe.
MAIN OPERATION: CarruselFotos (modal; el Modal base atrapa foco y cierra con Escape).
-->
<script lang="ts">
	/**
	 * @component CarruselFotos
	 * @description Modal estilo marketplace: a la izquierda la foto actual
	 *              con flechas y tira de miniaturas; a la derecha la posta
	 *              (título + cuerpo) con pestañas Post | Comentarios.
	 *
	 * @prop {string[]} photos - URLs en orden.
	 * @prop {object} post - Posta (título, cuerpo, comentarios vía PostChat).
	 * @prop {number} index - Índice inicial (bindeable: sigue la navegación).
	 * @prop {boolean} open - Apertura (bindeable).
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import PostChat from '$lib/features/posts/PostChat.svelte';
import DocRender from '$lib/features/posts/DocRender.svelte';
import { shortTitle } from '$lib/contracts/doc';
	import { safeUrl } from '$lib/utils';
	import type { Post } from '$lib/domain/post';

	type Props = {
		photos: string[];
		post: Post;
		index?: number;
		open?: boolean;
	};

	let { photos, post, index = $bindable(0), open = $bindable(false) }: Props = $props();

	let urls = $derived(photos.map((u) => safeUrl(u)).filter((u): u is string => u !== null));
	let i = $derived(Math.min(Math.max(0, index), Math.max(0, urls.length - 1)));
	type Tab = 'post' | 'comentarios';
	let tab = $state<Tab>('post');

	// Propósito: al abrir se arranca en la foto tocada y en la pestaña Post.
	$effect(() => {
		if (open) tab = 'post';
	});

	const go = (n: number): void => {
		if (urls.length === 0) return;
		index = (n + urls.length) % urls.length;
	};

	// Propósito: patrón APG tabs — ←/→/Inicio/Fin mueven entre pestañas
	// con activación automática, como en un tablist nativo.
	const onTabsKey = (e: KeyboardEvent, current: Tab, order: Tab[]): void => {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
		e.preventDefault();
		const at = order.indexOf(current);
		const next = e.key === 'Home' ? 0 : e.key === 'End' ? order.length - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length;
		tab = order[next];
		document.getElementById(`carrusel-tab-${order[next]}`)?.focus();
	};
	// y nunca mientras se escribe en un campo (el comentario usa ←/→).
	const onKey = (e: KeyboardEvent): void => {
		if (!open) return;
		const t = e.target as HTMLElement | null;
		if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
		if (e.key === 'ArrowLeft') go(i - 1);
		else if (e.key === 'ArrowRight') go(i + 1);
	};
</script>

<svelte:window onkeydown={onKey} />

<Modal bind:open title={shortTitle(post.doc)} ancho="panoramica">
	<div class="carrusel" class:sin-fotos={urls.length === 0}>
		<div class="fotos">
			{#if urls.length > 0}
				<div class="principal">
					<img src={urls[i]} alt={`Foto ${i + 1} de ${urls.length} de «${shortTitle(post.doc)}»`} />
					{#if urls.length > 1}
						<button type="button" class="flecha izq" aria-label="Foto anterior" onclick={() => go(i - 1)}><Icon name="ChevronLeft" tamano={24} /></button>
						<button type="button" class="flecha der" aria-label="Foto siguiente" onclick={() => go(i + 1)}><Icon name="ChevronRight" tamano={24} /></button>
						<p class="contador" aria-hidden="true">{i + 1} / {urls.length}</p>
					{/if}
				</div>
				{#if urls.length > 1}
					<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
					<div class="tira" role="group" aria-label="Miniaturas" onkeydown={(e) => {
						if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
						e.preventDefault();
						const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + urls.length) % urls.length;
						go(next);
						(e.currentTarget.querySelectorAll('button')[next] as HTMLElement | undefined)?.focus();
					}}>
						{#each urls as url, n (url)}
							<button
								type="button"
								aria-current={n === i ? true : undefined}
								aria-label={`Ver foto ${n + 1}`}
								class="mini"
								class:activa={n === i}
								onclick={() => go(n)}
							>
								<img src={url.includes('/medios/') ? `${url}?t=mini` : url} alt="" loading="lazy" />
							</button>
						{/each}
					</div>
				{/if}
			{/if}
		</div>
		<div class="lado">
			<div class="pestanas" role="tablist" aria-label="Vista del post">
				<button type="button" role="tab" id="carrusel-tab-post" aria-selected={tab === 'post'} aria-controls="carrusel-panel-post" tabindex={tab === 'post' ? 0 : -1} class:active={tab === 'post'} onclick={() => (tab = 'post')} onkeydown={(e) => onTabsKey(e, tab, ['post', 'comentarios'])}>Post</button>
				<button type="button" role="tab" id="carrusel-tab-comentarios" aria-selected={tab === 'comentarios'} aria-controls="carrusel-panel-comentarios" tabindex={tab === 'comentarios' ? 0 : -1} class:active={tab === 'comentarios'} onclick={() => (tab = 'comentarios')} onkeydown={(e) => onTabsKey(e, tab, ['post', 'comentarios'])}>Comentarios</button>
			</div>
			{#if tab === 'post'}
				<div role="tabpanel" id="carrusel-panel-post" tabindex="0" aria-labelledby="carrusel-tab-post">
					<DocRender doc={post.doc} postId={post.id} />
				</div>
			{:else}
				<div role="tabpanel" id="carrusel-panel-comentarios" tabindex="0" aria-labelledby="carrusel-tab-comentarios">
					<PostChat {post} hideTitle colapsable={false} />
				</div>
			{/if}
		</div>
	</div>
</Modal>

<style>
	.carrusel {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: 1rem;
		min-height: 0;
	}
	.fotos {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
	}
	.principal {
		position: relative;
		background: var(--color-ink-100);
		min-height: 0;
	}
	.principal img {
		width: 100%;
		height: auto;
		max-height: 55vh;
		object-fit: contain;
		display: block;
	}
	.flecha {
		position: absolute;
		top: 50%;
		translate: 0 -50%;
		width: 44px;
		height: 44px;
		border: 0;
		background: var(--color-scrim);
		color: var(--color-paper);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.flecha.izq {
		left: 0.5rem;
	}
	.flecha.der {
		right: 0.5rem;
	}
	.contador {
		position: absolute;
		right: 0.75rem;
		bottom: 0.5rem;
		margin: 0;
		color: var(--color-paper);
		font-size: var(--text-caption);
		background: var(--color-scrim);
		padding: 0.125rem 0.5rem;
	}
	.carrusel.sin-fotos {
		grid-template-columns: 1fr;
	}
	.carrusel.sin-fotos .lado {
		max-height: none;
	}
	.tira {
		display: flex;
		gap: 0.5rem;
		overflow-x: auto;
		padding-bottom: 0.25rem;
	}
	.mini {
		flex: none;
		width: 72px;
		height: 72px;
		padding: 0;
		border: 2px solid transparent;
		background: var(--color-ink-100);
		cursor: pointer;
	}
	.mini.activa {
		border-color: var(--color-brand);
	}
	.mini img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.lado {
		min-width: 0;
		min-height: 0;
	}
	.pestanas {
		display: flex;
		gap: 0;
		border-bottom: 1px solid var(--color-ink-200);
		margin-bottom: 0.75rem;
	}
	.pestanas button {
		flex: 1;
		min-height: 44px;
		border: 0;
		background: none;
		font-weight: 600;
		color: var(--color-ink-600);
		cursor: pointer;
	}
	.pestanas button.active {
		color: var(--color-ink-900);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	@media (max-width: 767px) {
		.carrusel {
			grid-template-columns: 1fr;
		}
	}
</style>
