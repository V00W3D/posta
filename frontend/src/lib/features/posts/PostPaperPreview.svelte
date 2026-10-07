<script lang="ts">
	/**
	 * @component PostPaperPreview
	 * @description Mini-preview vivo del estilo elegido en el form: un
	 *              posta chico con el mismo recorte, tinta, textura y letra
	 *              que va a tener la posta publicada.
	 */

	import { clipFondo, tintaFondo } from '$lib/features/posts/note-palette';
	import type { PostBorder, PostFont, PostTexture, PostInk } from '$lib/domain/post';

	type Props = {
		borde: PostBorder;
		intensidad: 1 | 2 | 3;
		textura: PostTexture;
		fuente: PostFont;
		tinta: PostInk;
		preview: string;
	};

	let { borde, intensidad, textura, fuente, tinta, preview }: Props = $props();

	let clip: string | null = $derived(clipFondo(borde, intensidad, 'preview'));
	let fondo: string = $derived(tintaFondo('preview', textura, tinta));
</script>

<div
	class="post-preview textura-{textura} fuente-{fuente} mt-3 border border-ink-200 px-4 py-3"
	class:post-recortado={clip !== null}
	style="{clip
		? `clip-path: ${clip};`
		: ''} background-color: {fondo}; filter: drop-shadow(0 4px 10px color-mix(in srgb, var(--color-ink-900) 18%, transparent));"
	aria-hidden="true"
>
	<p class="preview-titulo">{preview.trim() || 'Tu texto acá'}</p>
	<p class="mt-1 text-caption text-ink-600">Así se ve tu posta en el feed</p>
</div>

<style>
	.post-recortado {
	}
	.fuente-display .preview-titulo {
		font-family: var(--font-display);
		font-weight: 600;
	}
	.fuente-texto .preview-titulo {
		font-family: var(--font-body);
		font-weight: 600;
	}
	.fuente-mono .preview-titulo {
		font-family: var(--font-mono); /* token mono (DIS-02) */
		font-weight: 600;
	}
</style>
