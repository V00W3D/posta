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
	import { safeFormatDate } from '$lib/utils/format';
	import { verboResolver } from '$lib/domain/post';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
		open?: boolean;
		meetupText?: string | null;
	};

	let { post, open = $bindable(false), meetupText = null }: Props = $props();
</script>

	<Modal bind:open={open} title={shortTitle(post.doc)}>
		<div class="flex flex-col gap-4" aria-label="Detalle de la publicaciÃ³n">
			<GaleriaFotos photos={imageUrls(post.doc)} title={shortTitle(post.doc)} />
			<DocRender doc={post.doc} postId={post.id} />
			<PostDetails items={post.items ?? []} />
			{#if meetupText}
				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
					<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
					<p class="mt-1 text-body text-ink-700">{meetupText}</p>
				</section>
			{/if}
			<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
				<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
				<p class="mt-1 text-body text-ink-700">
					Publicada {safeFormatDate(post.created_at)}{typeof post.vistas === 'number'
						? ` · ${post.vistas} vistas`
						: ''}{post.expires_at ? ` · Vence ${safeFormatDate(post.expires_at)}` : ''}
				</p>
				{#if post.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">
						{verboResolver(post.categoria)}
					</p>{/if}
			</section>
		</div>
	</Modal>
