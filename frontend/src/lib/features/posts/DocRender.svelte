<!-- Render de solo lectura del documento de la posta (pieza 1 + bloques vivos). -->
<script lang="ts">
	import type { DocBlock, Span } from '$lib/contracts/doc';
	import PollBlock from '$lib/features/posts/PollBlock.svelte';
import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { fontClassOf } from '$lib/domain/fonts';

	/** Familia validada del tramo (lista cerrada, nada arbitrario). */
	/** Clase f-* del tramo (lista cerrada, nada arbitrario). */
	const fam = (s: Span): string => fontClassOf(s.font);

	type Props = {
		doc: DocBlock[];
		/** Id del post: habilita votar en bloques encuesta (sin él, solo lectura). */
		postId?: string;
		/** Clic en foto: el dueño del post abre su carrusel con (urls, índice). */
		onPhoto?: (urls: string[], index: number) => void;
		/** Si es true, no renderiza bloques de imagen (la galería los muestra aparte). */
		sinFotos?: boolean;
	};
	let { doc, postId, onPhoto, sinFotos = false }: Props = $props();

	const bloques = $derived(sinFotos ? doc.filter((b) => b.type !== 'image') : doc);
	const photos = $derived(bloques.filter((b) => b.type === 'image'));
	const photoUrls = $derived(photos.map((b) => (b.data as { url: string }).url));

	const mark = (s: Span): string =>
		[
			s.bold ? 'negrita' : '',
			s.italic ? 'cursiva' : '',
			s.color ? `c-${s.color.replace('#', '')}` : '',
			s.font ? fontClassOf(s.font) : ''
		].filter(Boolean).join(' ');

	// Textos largos se colapsan a 500 caracteres con Ver más/menos.
	const TEXT_LIMIT = 500;
	let expandidos = $state<Record<string, boolean>>({});
	let broken = $state<Record<string, boolean>>({});
	const plainText = (b: DocBlock): string =>
		((b.data as { spans: Span[] }).spans ?? []).map((s) => s.text).join('');
	/** Tramos recortados con presupuesto acumulado (respeta formato por tramo). */
	const tramosRecortados = (b: DocBlock): string[] => {
		const spans = ((b.data as { spans: Span[] }).spans ?? []).map((s) => s.text);
		const out: string[] = [];
		let queda = TEXT_LIMIT;
		for (const t of spans) {
			if (queda <= 0) out.push('');
			else if (t.length <= queda) {
				out.push(t);
				queda -= t.length;
			} else {
				out.push(t.slice(0, queda));
			queda = 0;
			}
		}
		return out;
	};
</script>

<div class="doc">
	{#each bloques as b (b.id)}
		{#if b.type === 'heading'}
			<h3 class="doc-titulo">{(b.data as { text: string }).text}</h3>
		{:else if b.type === 'subheading'}
			<h4 class="doc-subtitulo">{(b.data as { text: string }).text}</h4>
		{:else if b.type === 'text'}
			{@const largo = plainText(b).length > TEXT_LIMIT}
			{@const abierto = expandidos[b.id] === true}
			{@const recorte = largo && !abierto ? tramosRecortados(b) : null}
			<p class="doc-texto" id={`txt-${b.id}`}>
				{#each (b.data as { spans: Span[] }).spans as s, i}
					<span
						class={[mark(s), fam(s)].filter(Boolean).join(' ')}
						style={s.color ? `color:${s.color}` : ''}>{recorte !== null ? recorte[i] : s.text}</span
					>
				{/each}
				{#if largo && !abierto}…{/if}
			</p>
			{#if largo}
				<button type="button" class="doc-ver-mas" aria-expanded={abierto} aria-controls={`txt-${b.id}`} onclick={() => void (expandidos[b.id] = !abierto)}>{abierto ? 'Ver menos' : 'Ver más'}</button>
			{/if}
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
			{@const rows = (b.data as { rows: string[][] }).rows}
			<table class="doc-tabla">
				{#if rows.length > 0}
					<thead><tr>{#each rows[0] as cell}<th scope="col">{cell}</th>{/each}</tr></thead>
				{/if}
				<tbody>
					{#each rows.slice(1) as row}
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
				<img class="doc-foto" src={(b.data as { url: string }).url} alt="" loading="lazy" onerror={() => void (broken[b.id] = true)} />
				{#if broken[b.id]}<span class="doc-foto-rota">Foto no disponible</span>{/if}
			</button>
		{:else if b.type === 'video'}
			<video class="doc-video" src={(b.data as { url: string }).url} controls preload="none" aria-label="Video adjunto">
				<track kind="captions" srclang="es" label="Español" />
			</video>
		{:else if b.type === 'file'}
			{@const f = b.data as { url: string; name?: string }}
			{@const isPdf = /\.pdf([?#]|$)/i.test(f.url) || /\.pdf([?#]|$)/i.test(f.name ?? '')}
			<a
				class="doc-file round-md"
				href={f.url}
				target="_blank"
				rel="noreferrer"
				aria-label="Abrir {f.name ?? 'archivo adjunto'} (otra pestaña)"
			>
				{#if isPdf && !broken[`mini-${b.id}`]}
					<img
						class="doc-file-thumb"
						src={`${f.url}?t=mini`}
						alt=""
						loading="lazy"
						onerror={() => void (broken[`mini-${b.id}`] = true)}
					/>
				{:else}
					<span class="doc-file-thumb doc-file-icono" aria-hidden="true">
						<Icon name="FileText" tamano={24} decorativo />
					</span>
				{/if}
				<span class="doc-file-cuerpo">
					<span class="doc-file-nombre">{f.name ?? 'Archivo adjunto'}</span>
					<span class="doc-file-hint">Abrir en otra pestaña</span>
				</span>
			</a>
		{:else if b.type === 'audio'}
			<audio class="doc-audio" src={(b.data as { url: string }).url} controls preload="none" aria-label="Audio adjunto"></audio>
		{:else if b.type === 'place'}
			<p class="doc-lugar">
				<Icon name="MapPin" tamano={16} decorativo />
				<span>{(b.data as { text: string }).text}</span>
			</p>
		{:else if b.type === 'date'}
			<p class="doc-fecha">
				{(b.data as { label?: string }).label ?? ''} · {(b.data as { at: string }).at}
			</p>
		{:else if b.type === 'item'}
			{@const item = b.data as { title: string; description?: string; photo?: string; file?: { url: string; name?: string }; fields?: { key: string; value: string }[] }}
			<div class="doc-item">
				{#if item.photo}
					<button
						type="button"
						class="doc-item-media doc-foto-boton"
						onclick={() => onPhoto?.([item.photo as string], 0)}
						aria-label="Abrir foto del ítem"
					>
						<img class="doc-foto" src={item.photo} alt={item.title} loading="lazy" />
					</button>
				{:else if item.file}
					<a class="doc-item-media doc-item-archivo" href={item.file.url} target="_blank" rel="noreferrer" aria-label="Abrir {item.file.name ?? 'archivo'} (otra pestaña)">
						<img class="doc-item-portada" src="{item.file.url}?t=mini" alt="" loading="lazy" onerror={(e) => (e.currentTarget as HTMLImageElement | null)?.remove()} />
						<span class="doc-item-archivo-nombre">{item.file.name ?? 'Archivo'}</span>
					</a>
				{/if}
				<div class="doc-item-cuerpo">
					<p class="doc-item-titulo">{item.title}</p>
					{#if item.description}<p class="doc-item-desc">{item.description}</p>{/if}
					{#if item.fields?.length}
						<dl class="doc-item-pares">
							{#each item.fields as f}
								<div class="doc-item-par">
									<dt>{f.key}</dt>
									<dd>{f.value}</dd>
								</div>
							{/each}
						</dl>
					{/if}
				</div>
			</div>
		{:else if b.type === 'poll'}
			{@const poll = b.data as { question: string; options: string[]; multiple?: boolean; correct?: number; closesAt?: string }}
			{#if postId}
				<PollBlock
					postId={postId}
					blockId={b.id}
					question={poll.question}
					options={poll.options}
					multiple={poll.multiple}
					correct={poll.correct}
					closed={typeof poll.closesAt === 'string' && new Date(poll.closesAt).getTime() < Date.now()}
				/>
			{:else}
				<p class="doc-texto">{poll.question} ({poll.options.length} opciones)</p>
			{/if}
		{:else if b.type === 'link'}
			{@const link = b.data as { url: string; title?: string; image?: string; site?: string; description?: string }}
			<a class="doc-link" href={link.url} target="_blank" rel="noreferrer">
				{#if link.image}<img class="doc-link-img" src={link.image} alt="" loading="lazy" />{/if}
				<span class="doc-link-cuerpo">
					<span class="doc-link-titulo">{link.title ?? link.url}</span>
				{#if link.description}<span class="doc-link-desc">{link.description}</span>{/if}
					{#if link.site}<span class="doc-link-sitio">{link.site}</span>{/if}
					<span class="sr-only">(se abre en otra pestaña)</span>
				</span>
			</a>
		{/if}
	{/each}
</div>

<style>
	.doc { display: flex; flex-direction: column; gap: 0.375rem; min-width: 0; }
	.doc-titulo { font-size: 1.125rem; font-weight: 700; margin: 0; }
	.doc-subtitulo { font-size: 1rem; font-weight: 700; margin: 0; }
	.doc-texto { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
	.doc-ver-mas { min-height: 24px; padding: 0; border: none; background: none; color: var(--color-brand); font: inherit; font-weight: 700; cursor: pointer; }
	.doc-texto .negrita { font-weight: 700; }
	.doc-texto .cursiva { font-style: italic; }
	.doc-lista { margin: 0; padding-left: 1.5rem; }
	.doc-lista li::marker { color: var(--color-ink-600); font-weight: 700; }
	ul.doc-lista { list-style: disc; }
	ol.doc-lista { list-style: decimal; }
	.doc-cita { margin: 0; padding-left: 0.75rem; border-left: 3px solid var(--color-brand); font-size: 1rem; }
	.doc-linea { border: none; border-top: 1px solid var(--color-ink-200); margin: 0.25rem 0; }
	.doc-tabla { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
	.doc-tabla th, .doc-tabla td { border: 1px solid var(--color-ink-200); padding: 0.25rem 0.5rem; text-align: left; }
	.doc-tabla th { background: var(--color-ink-100); }
	.doc-foto-rota { display: flex; align-items: center; justify-content: center; min-height: 3rem; color: var(--color-ink-500); font-size: 0.875rem; }
	.doc-foto-boton { border: none; background: none; padding: 0; cursor: pointer; }
	.doc-foto { width: 100%; display: block; aspect-ratio: 4 / 3; object-fit: cover; background: var(--color-ink-100); }
	.doc-video, .doc-audio { width: 100%; min-width: 12rem; }
	.doc-file { display: flex; align-items: center; gap: 0.625rem; border: 1px solid var(--color-ink-200); background: var(--color-paper); padding: 0.625rem; text-decoration: none; color: inherit; }
	.doc-file-thumb { width: 5rem; height: 5rem; object-fit: cover; flex-shrink: 0; background: var(--color-ink-100); }
	.doc-file-icono { display: inline-flex; align-items: center; justify-content: center; color: var(--color-ink-500); }
	.doc-file-cuerpo { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; flex: 1; }
	.doc-file-nombre { font-size: 1rem; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.doc-file-hint { font-size: 0.8125rem; color: var(--color-ink-600); }
	.doc-fecha { margin: 0; font-size: 0.875rem; opacity: 0.8; }
	.doc-lugar { display: flex; align-items: center; gap: 0.375rem; margin: 0; font-size: 0.875rem; font-weight: 600; }
	.doc-item { border: 1px solid var(--color-ink-200); padding: 0.625rem; display: flex; flex-direction: row; gap: 0.625rem; align-items: flex-start; }
	.doc-item-media { width: 5rem; height: 5rem; object-fit: cover; flex-shrink: 0; }
	button.doc-item-media { padding: 0; }
	.doc-item-portada { width: 100%; height: 100%; object-fit: cover; display: block; }
	.doc-item-archivo-nombre { position: absolute; inset-inline: 0; bottom: 0; background: var(--color-scrim); color: var(--color-paper); font-size: 0.75rem; padding: 0.125rem 0.25rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	a.doc-item-media { position: relative; display: flex; align-items: center; justify-content: center; border: 1px solid var(--color-ink-300); font-size: 0.875rem; overflow-wrap: anywhere; text-decoration: none; color: inherit; }
	.doc-item-cuerpo { display: flex; flex-direction: column; gap: 0.375rem; min-width: 0; flex: 1; }
	.doc-item-titulo { margin: 0; font-weight: 700; font-size: 1rem; }
	.doc-item-desc { margin: 0; font-size: 1rem; white-space: pre-wrap; overflow-wrap: anywhere; }
	.doc-item-pares { margin: 0.25rem 0 0; align-self: flex-end; display: flex; flex-direction: column; gap: 0.125rem; text-align: right; }
	.doc-item-par dt { margin: 0; font-size: 0.875rem; opacity: 0.7; }
	.doc-item-par dd { margin: 0; font-weight: 700; font-size: 1.125rem; overflow-wrap: anywhere; }
	.doc-link { display: flex; gap: 0.625rem; border: 1px solid var(--color-ink-200); padding: 0.625rem; text-decoration: none; color: inherit; align-items: center; }
	.doc-link-img { width: 5rem; height: 5rem; object-fit: cover; flex-shrink: 0; }
	.doc-link-cuerpo { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
	.doc-link-titulo { font-weight: 700; font-size: 1rem; overflow-wrap: anywhere; }
	.doc-link-sitio { font-size: 0.8125rem; opacity: 0.7; }
	.doc-link-desc { font-size: 0.875rem; overflow-wrap: anywhere; }
</style>
