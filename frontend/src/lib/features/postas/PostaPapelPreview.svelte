<script lang="ts">
	/**
	 * @component PostaPapelPreview
	 * @description Mini-preview vivo del estilo elegido en el form: un
	 *              papelito chico con el mismo recorte, textura y letra
	 *              que va a tener la posta publicada.
	 */

	import { clipPapel } from '$lib/features/postas/papel';
	import type { PostaBorde, PostaFuente, PostaTextura } from '$lib/domain/posta';

	interface Props {
		borde: PostaBorde;
		intensidad: 1 | 2 | 3;
		textura: PostaTextura;
		fuente: PostaFuente;
		titulo: string;
	}

	let { borde, intensidad, textura, fuente, titulo }: Props = $props();

	let clip: string | null = $derived(clipPapel(borde, intensidad, 'preview'));
</script>

<div
	class="papel-preview textura-{textura} fuente-{fuente} mt-3 border border-ink-200 px-4 py-3"
	class:papel-recortado={clip !== null}
	style={clip ? `clip-path: ${clip};` : undefined}
	aria-hidden="true"
>
	<p class="preview-titulo">{titulo.trim() || 'Tu título acá'}</p>
	<p class="mt-1 text-caption text-ink-600">Así se ve tu papelito en la cartelera</p>
</div>

<style>
	.papel-preview {
		background-color: var(--color-paper-raised);
	}
	.papel-recortado {
		border-radius: 0;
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
		font-family: ui-monospace, Menlo, Consolas, monospace;
		font-weight: 600;
	}
</style>
