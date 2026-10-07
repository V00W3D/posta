<!-- Render de solo lectura del documento de la posta (pieza 1 del creador).
	12 tipos v1; item-ref y poll muestran reserva hasta las piezas 2 y 4. -->
<script lang="ts">
	import type { DocBlock, Span } from '$lib/domain/doc';

	type Props = {
		doc: DocBlock[];
		/** Clic en foto: el dueño del post abre su carrusel con (urls, índice). */
		onPhoto?: (urls: string[], index: number) => void;
	};
	let { doc, onPhoto }: Props = $props();

	const photos = $derived(doc.filter((b) => b.type === 'image'));
	const photoUrls = $derived(photos.map((b) => (b.data as { url: string }).url));

	const mark = (s: Span): string =>
		[
			s.bold ? 'negrita' : '',
			s.italic ? 'cursiva' : '',
			s.color ? `c-${s.color.replace('#', '')}` : ''
		].filter(Boolean).join(' ');
</script>

<div class="doc">
	{#each doc as b (b.id)}
		{#if b.type === 'heading'}
			<h3 class="doc-titulo">{(b.data as { text: string }).text}</h3>
		{:else if b.type === 'subheading'}
			<h4 class="doc-subtitulo">{(b.data as { text: string }).text}</h4>
		{:else if b.type === 'text'}
			<p class="doc-texto">
				{#each (b.data as { spans: Span[] }).spans as s}
					<span
						class={mark(s)}
						style={s.color ? `color:${s.color}` : ''}>{s.text}</span
					>
				{/each}
			</p>
		{:else if b.type === 'list'}
			{#if (b.data as { ordered: boolean }).ordered}
				<ol class="doc-lista">
					{#each (b.data as { items: string[] }).items as it}<li>{it}</li>{/each}
				</ol>
			{:else}
				<ul class="doc-lista">
					{#each (b.data as { items: string[] }).items as it}<li>{it}</li>{/each}
				</ul>
			{/if}
		{:else if b.type === 'quote'}
			<blockquote class="doc-cita">{(b.data as { text: string }).text}</blockquote>
		{:else if b.type === 'divider'}
			<hr class="doc-linea" />
		{:else if b.type === 'table'}
			<table class="doc-tabla">
				<tbody>
					{#each (b.data as { rows: string[][] }).rows as row}
						<tr>{#each row as cell}<td>{cell}</td>{/each}</tr>
					{/each}
				</tbody>
			</table>
		{:else if b.type === 'image'}
			<button
				type="button"
				class="doc-foto-boton"
				onclick={() => onPhoto?.(photoUrls, photoUrls.indexOf((b.data as { url: string }).url))}
				aria-label="Abrir foto"
			>
				<img class="doc-foto" src={(b.data as { url: string }).url} alt="" loading="lazy" />
			</button>
		{:else if b.type === 'video'}
			<video class="doc-video" src={(b.data as { url: string }).url} controls preload="none"></video>
		{:else if b.type === 'file'}
			<a class="doc-archivo" href={(b.data as { url: string }).url} target="_blank" rel="noreferrer">
				{(b.data as { name?: string }).name ?? 'Archivo adjunto'}
			</a>
		{:else if b.type === 'audio'}
			<audio class="doc-audio" src={(b.data as { url: string }).url} controls preload="none"></audio>
		{:else if b.type === 'date'}
			<p class="doc-fecha">
				{(b.data as { label?: string }).label ?? ''} · {(b.data as { at: string }).at}
			</p>
		{:else if b.type === 'item-ref'}
			<p class="doc-reserva">[Ítem del catálogo — pieza 2]</p>
		{:else if b.type === 'poll'}
			<p class="doc-reserva">{(b.data as { question: string }).question} [Encuesta — pieza 4]</p>
		{/if}
	{/each}
</div>

<style>
	.doc { display: flex; flex-direction: column; gap: 0.5rem; min-width: 0; }
	.doc-titulo { font-size: 1.125rem; font-weight: 700; margin: 0; }
	.doc-subtitulo { font-size: 1rem; font-weight: 700; margin: 0; }
	.doc-texto { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
	.doc-texto .negrita { font-weight: 700; }
	.doc-texto .cursiva { font-style: italic; }
	.doc-lista { margin: 0; padding-left: 1.25rem; }
	.doc-cita { margin: 0; padding-left: 0.75rem; border-left: 3px solid var(--color-brand); font-size: 1rem; }
	.doc-linea { border: none; border-top: 1px solid var(--color-ink-200); margin: 0.25rem 0; }
	.doc-tabla { border-collapse: collapse; font-size: 0.875rem; }
	.doc-tabla td { border: 1px solid var(--color-ink-200); padding: 0.25rem 0.5rem; }
	.doc-foto-boton { border: none; background: none; padding: 0; cursor: pointer; }
	.doc-foto { width: 100%; display: block; }
	.doc-video, .doc-audio { width: 100%; }
	.doc-archivo { font-size: 0.875rem; }
	.doc-fecha { margin: 0; font-size: 0.875rem; opacity: 0.8; }
	.doc-reserva { margin: 0; font-size: 0.875rem; opacity: 0.7; }
</style>
