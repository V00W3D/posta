<!--
TYPE: Functional
ROLE: Modal de detalle de PostNote (foto, renglones, encuentro, datos).
RESPONSIBILITY: Contenido que antes vivía en la pestaña Detalle.
MAIN OPERATION: Ninguna propia; se abre/cierra con bind:open del padre.
-->
<script lang="ts">
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import GaleriaFotos from '$lib/features/posts/GaleriaFotos.svelte';
	import DocRender from '$lib/features/posts/DocRender.svelte';
	import PostDetails from '$lib/features/posts/PostDetails.svelte';
	import { imageUrls, shortTitle } from '$lib/contracts/doc';
	import { safeFormatDate } from '$lib/utils';
	import { verboResolver } from '$lib/domain/post';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
		open?: boolean;
		meetupText?: string | null;
	};

	let { post, open = $bindable(false), meetupText = null }: Props = $props();

	const fotos = $derived(imageUrls(post.doc));
</script>

	<Modal bind:open={open} title={`Publicación de @${post.author_username}`}>
		<div class="flex flex-col gap-4 {fotos.length > 0 ? 'md:flex-row' : ''}" aria-label="Detalle de la publicación">
			{#if fotos.length > 0}
				<div class="md:w-1/2">
					<GaleriaFotos photos={fotos} title={shortTitle(post.doc)} />
				</div>
			{/if}
			<div class="flex flex-col gap-4 {fotos.length > 0 ? 'md:w-1/2' : ''}">
				<DocRender doc={post.doc} postId={post.id} sinFotos={fotos.length > 0} />
					<PostDetails items={post.items ?? []} />
					{#if meetupText}
						<section class="round-lg border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
							<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
							<p class="mt-1 text-body text-ink-700">{meetupText}</p>
						</section>
					{/if}
					<section class="round-lg border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
						<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
						<p class="mt-1 text-body text-ink-700">
							Publicada {safeFormatDate(post.created_at)}{typeof post.vistas === 'number'
								? ` · ${post.vistas} vistas`
								: ''}{post.expires_at ? ` · Vence ${safeFormatDate(post.expires_at)}` : ''}
						</p>
						{#if post.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">
								{verboResolver(post.canal)}
							</p>{/if}
					</section>
			</div>
		</div>
	</Modal>
