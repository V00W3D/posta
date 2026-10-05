<!--
TYPE: Functional
ROLE: Detalle expandido inline del feed (POST-10 + nav POST-11)
RESPONSIBILITY: Composición del detalle de una posta dentro de su tarjeta del feed
MAIN OPERATION: Carga GET /postas/:id y dibuja PostNote completo + nav de 4 pestañas (Comentarios/PostChat, Respuestas, Detalle, Más)
-->
<script lang="ts">
	/**
	 * @component PostExpandido
	 * @description Composición del detalle inline (POST-10): la misma
	 *              composición de routes/postas/[id] — papelito completo,
	 *              detalles, conversación y lateral — montada dentro de la
	 *              tarjeta del feed. No cambia la lógica del detalle.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postsApi, responsesApi } from '$lib/features/posts/api';
	import { VERB_LABELS, verboResolver, verbsOf, verbsForPost } from '$lib/domain/post';
	import { responseRows, buildResponsePayload, loginRedirect } from '$lib/features/posts/detail';
	import { encuentroFijadoDe } from '$lib/features/posts/conversation';
	import { isCategoryVerb } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import PostNote from '$lib/features/posts/PostNote.svelte';
	import { ERRORES, caida, invalidVerbFor } from '$lib/voz/messages';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import { safeFormatDate } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ResourceUnavailable from '$lib/features/errores/ResourceUnavailable.svelte';
	import PostDetails from '$lib/features/posts/PostDetails.svelte';
	import PostChat from '$lib/features/posts/PostChat.svelte';
	import BotonSeguir from '$lib/features/world/FollowButton.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { shareUrl, copiarAlPortapapeles } from '$lib/features/posts/share';
	import { toast } from '$lib/stores/toast.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { classifyError } from '$lib/features/errores/clasificar';

	type Props = {
		postId: string;
		onClose: () => void;
		onChange?: () => void;
	};

	let { postId, onClose, onChange }: Props = $props();

	const detail = createResource(() => postsApi.detalle(postId));

	let post = $derived(detail.getData());
	let detailError = $derived(detail.getError());
	let noDisponible = $derived(
		detailError != null &&
			!post &&
			classifyError((detailError as { status?: number }).status ?? 0) === 'no-disponible'
	);

	let counts = $state<Record<string, number>>({});
	let myResponses = $state<string[]>([]);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let reportModal = $state(false);
	let deleting = $state(false);
	let viewerPhoto = $state(false);
	let viewerTrigger: HTMLElement | null = null;
	let isMine = $derived(post ? session.esAutor(post.author_id) : false);
	let etiquetaVerbo = $derived((t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t);
	let meetup = $derived(post ? encuentroFijadoDe(post.items ?? [], []) : null);

	// Propósito: nav inferior del post (POST-11): organiza el contenido
	// debajo del papelito en 4 pestañas; todo inline, nada navega.
	// Sin contador vivo en Comentarios: PostChat no expone conteo y
	// tocarlo está fuera del límite (solo routes/feed/).
	let tab = $state<'comentarios' | 'respuestas' | 'detalle' | 'mas'>('comentarios');

	// Propósito: espejar counts/adhesiones de la posta cargada (igual que el detalle).
	$effect(() => {
		if (post) {
			counts = { ...post.adhesiones };
			myResponses = [...(post.mis_adhesiones ?? [])];
		}
	});

	// Propósito: Esc cierra el visor y devuelve el foco al disparador.
	$effect(() => {
		if (!viewerPhoto) return;
		const nodo = document.getElementById(`visor-foto-${postId}`);
		(viewerTrigger as HTMLElement | null)?.blur?.();
		nodo?.focus();
		const alTecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape') closeViewer();
		};
		document.addEventListener('keydown', alTecla);
		return () => document.removeEventListener('keydown', alTecla);
	});

	onMount(() => {
		void detail.reload();
	});

	// Propósito: si el id cambia sin remontar, recarga datos.
	$effect(() => {
		const current = postId;
		if (!current) return;
		void detail.reload();
	});

	// Propósito: exige sesión para actuar; sin sesión va a /login con redirect al inline.
	const requireSession = async (): Promise<boolean> => {
		if (session.getAutenticado() || !post) return true;
		await goto(loginRedirect(post.id));
		return false;
	}

	// Propósito: toggle de adhesión con sesión (misma lógica del detalle).
	const toggleResponse = async (type: string) => {
		if (!post || !(await requireSession())) return;
		const payload = buildResponsePayload(type, post.categoria, undefined, isCategoryVerb);
		if ('error' in payload) {
			toast.show('error', payload.error);
			return;
		}
		if (!isCategoryVerb(post.categoria, type)) {
			toast.show('error', invalidVerbFor(type));
			return;
		}
		try {
			if (myResponses.includes(type)) {
				await responsesApi.sacar(post.id, type);
				myResponses = myResponses.filter((x) => x !== type);
				counts = { ...counts, [type]: Math.max(0, (counts[type] ?? 0) - 1) };
			} else {
				await responsesApi.adherir(post.id, type);
				myResponses = [...myResponses, type];
				counts = { ...counts, [type]: (counts[type] ?? 0) + 1 };
			}
			onChange?.();
		} catch (e) {
			const status = (e as { status?: number })?.status;
			if (status === 404) {
				await detail.reload();
				return;
			}
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	}

	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (igual que FeedCard).
	const masVerbos = () => {
		if (!post) return;
		const extras = verbsForPost(post).slice(2);
		if (extras.length > 0) void toggleResponse(extras[0]);
	}

	// Propósito: guardar idempotente con sesión.
	const savePost = async () => {
		if (!post || !(await requireSession())) return;
		try {
			if (post.guardada) await postsApi.desguardar(post.id);
			else await postsApi.guardar(post.id);
			post.guardada = !post.guardada;
			onChange?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('guardar'));
		}
	}

	// Propósito: resolver idempotente del autor; ante éxito recarga el detalle.
	const resolvePost = async () => {
		if (!post) return;
		try {
			await postsApi.resolver(post.id);
			toast.show('success', `${verboResolver(post.categoria)} — listo`);
			await detail.reload();
			onChange?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	}

	// Propósito: borrar con confirmación modal y colapsar (solo autor).
	const deletePost = async () => {
		if (!post) return;
		const ok = await confirmDialog
			.request({
				title: 'Borrar post',
				message: `¿Borrar «${post.titulo}»? Esta acción no se puede deshacer.`,
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		deleting = true;
		try {
			await postsApi.borrar(post.id);
			toast.show('success', 'Posta borrada');
			onChange?.();
			onClose();
		} catch (e) {
			deleting = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	}

	// Propósito: silenciar al autor (no autores); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!post || !(await requireSession())) return;
		try {
			await worldApi.silenciarA(post.author_username);
			toast.show('success', `Silenciaste a @${post.author_username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		}
	}

	// Propósito: abrir el menú nativo (celular); si no existe, copia el enlace.
	const shareNative = async () => {
		if (!post) return;
		const url = shareUrl(post.id);
		if (typeof navigator.share === 'function') {
			try {
				await navigator.share({ title: post.titulo, url });
			} catch {
				// El usuario cerró el menú: no es un error, no se avisa nada.
			}
			return;
		}
		const ok = await copiarAlPortapapeles(url);
		toast.show(ok ? 'success' : 'error', ok ? 'Enlace copiado' : 'No se pudo copiar');
	}

	// Propósito: abre el visor recordando el disparador para devolverle el foco.
	const openViewer = (source: HTMLElement | null) => {
		viewerTrigger = source;
		viewerPhoto = true;
	}

	// Propósito: cierra el visor y devuelve el foco al disparador.
	const closeViewer = () => {
		viewerPhoto = false;
		viewerTrigger?.focus?.();
		viewerTrigger = null;
	}
</script>

<section aria-label="Detalle expandido de la posta" class="detalle-inline">
	{#if noDisponible && !detail.getLoading()}
		<ResourceUnavailable />
	{:else}
		<EstadoVista
			cargando={detail.getLoading()}
			error={detailError && detailError.status !== 404 ? (detailError.message ?? ERRORES.carga) : null}
			vacio={!post}
			titleVacio="Este papelito ya no está clavado"
			textVacio="Capaz se borró, venció o el enlace está mal."
			etiquetaActionVacio="Colapsar"
			onactionVacio={onClose}
			onreintentar={() => detail.reload()}
		>
			{#if post}
				<div class="flex justify-end">
					<Button variant="ghost" size="sm" onclick={onClose}>Colapsar</Button>
				</div>
				<article class="mx-auto w-full" aria-label="Papelito completo">
					<PostNote
						post={post}
						size="completo"
						saved={post.guardada}
						isDeleting={deleting}
						isMine={isMine}
						myResponses={myResponses}
						counts={counts}
						verbLabels={etiquetaVerbo}
						onRespond={(t) => void toggleResponse(t)}
						onMore={masVerbos}
						onSave={() => void savePost()}
						onShare={() => void shareNative()}
						onMute={() => void muteAuthor()}
						onReport={() => reportRef?.abrir()}
						onEdit={() => void goto(`/postas/${post.id}/editar`)}
						onDelete={() => void deletePost()}
						onAuthor={() => void goto(`/user/${post.author_username}`)}
					/>
				</article>

				<div aria-label="Secciones del post" class="mt-4 flex w-full border-b border-ink-200" role="tablist">
					{#each [{ id: 'comentarios', label: 'Comentarios' }, { id: 'respuestas', label: 'Respuestas' }, { id: 'detalle', label: 'Detalle' }, { id: 'mas', label: 'Más' }] as t}
						<button
							type="button"
							role="tab"
							aria-selected={tab === t.id}
							aria-label={t.label}
							class="min-h-[44px] flex-1 px-2 text-body {tab === t.id ? 'font-semibold text-ink-900 underline underline-offset-4' : 'text-ink-600'}"
							onclick={() => (tab = t.id as typeof tab)}
						>{t.label}</button>
					{/each}
				</div>

				{#if tab === 'comentarios'}
				<div class="mt-4 flex w-full flex-col" aria-label="Conversación" role="tabpanel">
					<PostChat post={post} onchange={() => detail.reload()} />
				</div>
				{/if}

				{#if tab === 'respuestas'}
				<div class="mt-4 border border-ink-200 bg-paper-raised p-3" aria-label="Estadísticas" role="tabpanel">
					<h2 class="font-display text-base font-semibold text-ink-900">Estadísticas</h2>
					<ul class="mt-2 flex flex-col gap-1">
						{#each responseRows(post.categoria, counts, verbsOf, post.propiedades ?? []) as f}
							<li class="flex items-center justify-between text-body text-ink-700">
								<button
									type="button"
									class="min-h-[44px] text-left hover:underline {myResponses.includes(f.type) ? 'font-semibold' : ''}"
									aria-pressed={myResponses.includes(f.type)}
									aria-label="Adherir con {etiquetaVerbo(f.type)}"
									onclick={() => void toggleResponse(f.type)}
								>{etiquetaVerbo(f.type)}</button><span class="font-semibold">{f.count}</span>
							</li>
						{/each}
					</ul>
					{#if responseRows(post.categoria, counts, verbsOf, post.propiedades ?? []).every((f) => f.count === 0)}
						<p class="text-body text-ink-600">Todavía sin respuestas.</p>
					{/if}
				</div>
				{/if}

				{#if tab === 'detalle'}
				<div class="mt-4 flex w-full flex-col gap-4" role="tabpanel" aria-label="Detalle">
					{#if post.foto}
						<button
							type="button"
							class="block w-full"
							aria-label="Ampliar foto de la posta"
							onclick={(e) => openViewer(e.currentTarget)}
						>
							<img src={post.foto} alt="Foto de {post.titulo}" class="aspect-[4/3] w-full object-cover" loading="lazy" />
						</button>
					{/if}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Renglones">
						<PostDetails items={post.items ?? []} />
					</section>
					{#if meetup}
						<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
							<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
							<p class="mt-1 text-body text-ink-700">{meetup}</p>
						</section>
					{/if}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
						<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
						<p class="mt-1 text-body text-ink-700">
							Publicada {safeFormatDate(post.created_at)}{typeof post.vistas === 'number' ? ` · ${post.vistas} vistas` : ''}{post.expires_at ? ` · Vence ${safeFormatDate(post.expires_at)}` : ''}
						</p>
						{#if post.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">{verboResolver(post.categoria)}</p>{/if}
					</section>
				</div>
				{/if}

				{#if tab === 'mas'}
				<div class="mt-4 flex w-full flex-col gap-4" aria-label="Más acciones" role="tabpanel">
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Autor">
						<h2 class="font-display text-base font-semibold text-ink-900">Autor</h2>
						<div class="mt-2 flex items-center gap-3">
							<span class="flex h-16 w-16 shrink-0 items-center justify-center bg-ink-200 text-xl font-semibold text-ink-700" aria-hidden="true">
								{post.author_username.slice(0, 1).toUpperCase()}
							</span>
							<div class="min-w-0">
								<p class="truncate text-body font-semibold text-ink-900">@{post.author_username}</p>
								{#if post.author_vive_en}<p class="text-caption text-ink-600">{post.author_vive_en}</p>{/if}
							</div>
						</div>
						{#if !isMine}
							<div class="mt-2 flex gap-2">
								<BotonSeguir username={post.author_username} />
							</div>
						{/if}
					</section>

					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Acciones">
						<h2 class="font-display text-base font-semibold text-ink-900">Acciones</h2>
						<div class="mt-2 flex flex-col gap-1">
							<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => void shareNative()}>Compartir</button>
							<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => void savePost()}>{post.guardada ? 'Desguardar' : 'Guardar'}</button>
							<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => reportRef?.abrir()}>Reportar</button>
							{#if !isMine}
								<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => void muteAuthor()}>Silenciar a @{post.author_username}</button>
							{/if}
							{#if isMine && !post.resolved}
								<button type="button" class="min-h-[44px] text-left text-body font-semibold text-ink-700 hover:underline" onclick={() => void resolvePost()}>{verboResolver(post.categoria)}</button>
							{/if}
							{#if isMine}
								<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => void goto(`/postas/${post.id}/editar`)}>Editar</button>
								<button type="button" class="min-h-[44px] text-left text-body text-ink-700 hover:underline" onclick={() => void deletePost()}>Borrar</button>
							{/if}
						</div>
					</section>
				</div>
				{/if}

				<ReportarModal
					bind:this={reportRef}
					bind:open={reportModal}
					objectType="posta"
					objectId={post.id}
					titulo="Reportar post"
				/>

				{#if viewerPhoto && post.foto}
					<div
						id="visor-foto-{postId}"
						class="fixed inset-0 z-hoja flex items-center justify-center bg-black/90 p-4"
						role="dialog"
						aria-modal="true"
						aria-label="Foto de {post.titulo}"
						tabindex="-1"
					>
						<img src={post.foto} alt="Foto de {post.titulo}" class="max-h-full max-w-full object-contain" />
						<Button variant="secondary" size="sm" onclick={closeViewer}>Cerrar (Esc)</Button>
					</div>
				{/if}
			{/if}
		</EstadoVista>
	{/if}
</section>

<style>
	.detalle-inline {
		margin-top: 0.75rem;
		border-top: 1px solid var(--color-ink-200);
		padding-top: 0.75rem;
	}
</style>
