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
	 * @prop {string[]} fotos - URLs en orden.
	 * @prop {object} post - Posta (título, cuerpo, comentarios vía PostChat).
	 * @prop {number} indice - Índice inicial (bindeable: sigue la navegación).
	 * @prop {boolean} open - Apertura (bindeable).
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import PostChat from '$lib/features/posts/PostChat.svelte';
	import { safeUrl } from '$lib/utils/format';
	import type { Post } from '$lib/domain/post';

	type Props = {
		fotos: string[];
		post: Post;
		indice?: number;
		open?: boolean;
	};

	let { fotos, post, indice = $bindable(0), open = $bindable(false) }: Props = $props();

	let urls = $derived(fotos.map((u) => safeUrl(u)).filter((u): u is string => u !== null));
	let i = $derived(Math.min(Math.max(0, indice), Math.max(0, urls.length - 1)));
	type Pestana = 'post' | 'comentarios';
	let pestana = $state<Pestana>('post');

	// Propósito: al abrir se arranca en la foto tocada y en la pestaña Post.
	$effect(() => {
		if (open) pestana = 'post';
	});

	const ir = (n: number): void => {
		if (urls.length === 0) return;
		indice = (n + urls.length) % urls.length;
	};

	// Propósito: flechas del teclado solo cuando este modal está abierto.
	const alTecla = (e: KeyboardEvent): void => {
		if (!open) return;
		if (e.key === 'ArrowLeft') ir(i - 1);
		else if (e.key === 'ArrowRight') ir(i + 1);
	};
</script>

<svelte:window onkeydown={alTecla} />

<Modal bind:open title={post.titulo} ancho="panoramica">
	<div class="carrusel">
		<div class="fotos">
			{#if urls.length > 0}
				<div class="principal">
					<img src={urls[i]} alt={`Foto ${i + 1} de ${urls.length} de «${post.titulo}»`} />
					{#if urls.length > 1}
						<button type="button" class="flecha izq" aria-label="Foto anterior" onclick={() => ir(i - 1)}><Icon name="ChevronLeft" tamano={24} /></button>
						<button type="button" class="flecha der" aria-label="Foto siguiente" onclick={() => ir(i + 1)}><Icon name="ChevronRight" tamano={24} /></button>
						<p class="contador" aria-hidden="true">{i + 1} / {urls.length}</p>
					{/if}
				</div>
				{#if urls.length > 1}
					<div class="tira" role="tablist" aria-label="Miniaturas">
						{#each urls as url, n (url)}
							<button
								type="button"
								role="tab"
								aria-selected={n === i}
								aria-label={`Ver foto ${n + 1}`}
								class="mini"
								class:activa={n === i}
								onclick={() => ir(n)}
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
				<button type="button" role="tab" aria-selected={pestana === 'post'} class:active={pestana === 'post'} onclick={() => (pestana = 'post')}>Post</button>
				<button type="button" role="tab" aria-selected={pestana === 'comentarios'} class:active={pestana === 'comentarios'} onclick={() => (pestana = 'comentarios')}>Comentarios</button>
			</div>
			{#if pestana === 'post'}
				<h2 class="titulo">{post.titulo}</h2>
				<p class="cuerpo">{post.cuerpo}</p>
			{:else}
				<PostChat {post} hideTitle colapsable={false} />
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
		background: #000;
		aspect-ratio: 4 / 3;
		max-height: 55vh;
		min-height: 0;
	}
	.principal img {
		width: 100%;
		height: 100%;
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
		background: rgb(3 8 16 / 0.55);
		color: #fff;
		font-size: 1.75rem;
		line-height: 1;
		cursor: pointer;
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
		color: #fff;
		font-size: var(--text-caption);
		background: rgb(3 8 16 / 0.55);
		padding: 0.125rem 0.5rem;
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
		max-height: 70vh;
		overflow-y: auto;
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
	.titulo {
		font-family: var(--font-display);
		font-size: var(--text-display);
		line-height: 1.15;
		margin: 0 0 0.5rem;
		overflow-wrap: anywhere;
	}
	.cuerpo {
		margin: 0;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	@media (max-width: 767px) {
		.carrusel {
			grid-template-columns: 1fr;
		}
	}
</style>
