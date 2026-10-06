<!--
TYPE: Functional
ROLE: Detalle expandido inline del feed (POST-10 + región POST-13, detalle en modal POST-12)
RESPONSIBILITY: Composición del detalle de una posta dentro de su tarjeta del feed
MAIN OPERATION: Carga GET /postas/:id y dibuja PostNote completo + navbar [Comentarios | Métricas | Más]; el detalle vive en el modal del "···" de PostNote
-->
<script lang="ts">
	/**
	 * @component PostExpandido
	 * @description Composición del detalle inline (POST-10): la misma
	 *              composición de routes/postas/[id] — posta completo,
	 *              detalles, conversación y lateral — montada dentro de la
	 *              tarjeta del feed. No cambia la lógica del detalle.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postsApi, responsesApi, reactionsApi, seenApi } from '$lib/features/posts/api';
	import { watchSeen } from '$lib/features/posts/seenObserver';
	import SeenViewers from '$lib/features/posts/SeenViewers.svelte';
	import { VERB_LABELS, verboResolver, verbsForPost } from '$lib/domain/post';
	import { buildResponsePayload, loginRedirect } from '$lib/features/posts/detail';
	import { encuentroFijadoDe } from '$lib/features/posts/conversation';
	import { isCategoryVerb } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import PostNote from '$lib/features/posts/PostNote.svelte';
	import { ERRORES, caida, invalidVerbFor } from '$lib/voz/messages';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ResourceUnavailable from '$lib/features/errores/ResourceUnavailable.svelte';
	import PostChat from '$lib/features/posts/PostChat.svelte';
	import PostMetrics from '$lib/features/posts/PostMetrics.svelte';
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
	let reactionCounts = $state<Record<string, number>>({});
	let reactionMine = $state<string[]>([]);
	let reactors = $state<Record<string, { username: string; created_at: string }[]> | null>(null);
	let viewers = $state<string[] | null>(null);
	let detailSection = $state<HTMLElement | null>(null);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let reportModal = $state(false);
	let deleting = $state(false);
	// Propósito: POST-20 navbar [Comentarios | Métricas | Más]; Métricas
	// usa PostMetrics (POST-21, SVG propio determinista del frontend).
	let tab = $state<'comentarios' | 'metricas' | 'mas'>('comentarios');
	let isMine = $derived(post ? session.esAutor(post.author_id) : false);
	let etiquetaVerbo = $derived((t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t);
	// Propósito: texto del encuentro fijado para el modal de detalle del "···" (POST-12).
	let meetupText = $derived(post ? encuentroFijadoDe(post.items ?? [], []) : null);

	// Propósito: región única de conversación (POST-13): sin pestañas ni
	// título propio; PostChat trae caja + lista con "Cargar anteriores".
	// Sin contador vivo: PostChat no expone conteo y tocarlo está fuera
	// del límite (solo routes/feed/). data-post-id: gancho estable para
	// correlacionar decisiones futuras (IA-02); sin modelo ni llamadas.
	// (sin estado de tab: Comentarios/Respuestas colapsados en la región).

	// Propósito: espejar counts/adhesiones de la posta cargada (igual que el detalle).
	$effect(() => {
		if (post) {
			counts = { ...post.adhesiones };
			myResponses = [...(post['mis_adhesiones'] ?? [])];
			reactionCounts = { ...post.reacciones };
			reactionMine = [...(post.my_reactions ?? [])];
		}
	});

	onMount(() => {
		// UI-56: una sola carga inicial; el $effect de abajo la cubre si
		// el id ya está fijo (createResource dedupea el vuelo compartido).
		void detail.load();
	});

	// Propósito: si el id cambia sin remontar, recarga datos.
	// UI-56: no refetchea en el montaje inicial (ya lo hizo load()).
	let firstSeenId: string | null = null;
	$effect(() => {
		const current = postId;
		if (!current) return;
		if (firstSeenId === null) {
			firstSeenId = current;
			return;
		}
		if (current === firstSeenId) return;
		firstSeenId = current;
		void detail.reload();
	});

	// Propósito: exige sesión para actuar; sin sesión va a /login con redirect al inline.
	const requireSession = async (): Promise<boolean> => {
		if (session.getAutenticado() || !post) return true;
		await goto(loginRedirect(post.id));
		return false;
	};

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
	};

	// Propósito: toggle de reacción con sesión (misma lógica de adhesión).
	const toggleReaction = async (emoji: string) => {
		if (!post || !(await requireSession())) return;
		try {
			if (reactionMine.includes(emoji)) {
				await reactionsApi.sacar(post.id, emoji);
				reactionMine = reactionMine.filter((x) => x !== emoji);
				reactionCounts = {
					...reactionCounts,
					[emoji]: Math.max(0, (reactionCounts[emoji] ?? 0) - 1)
				};
			} else {
				await reactionsApi.reaccionar(post.id, emoji);
				reactionMine = [...reactionMine, emoji];
				reactionCounts = { ...reactionCounts, [emoji]: (reactionCounts[emoji] ?? 0) + 1 };
			}
			onChange?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	};

	// Propósito: visto realista (POST-16): tras 3s visible con sesión se
	// registra una sola vez por detalle; sin sesión no se registra nada.
	$effect(() => {
		const element = detailSection;
		if (!element) return;
		return watchSeen(element, postId);
	});

	// Propósito: quién vio lo ve SOLO el autor; se pide junto a quién
	// reaccionó. Si falla, queda null y no se dibuja nada.
	$effect(() => {
		const p = post;
		if (!p || !session.esAutor(p.author_id) || viewers) return;
		void seenApi
			.viewers(p.id)
			.then((r) => {
				viewers = r.viewers ?? null;
			})
			.catch(() => {});
	});
	// Propósito: quién reaccionó lo ve SOLO el autor; se pide al expandir.
	// Propósito: quién reaccionó lo ve SOLO el autor; se pide al expandir.
	$effect(() => {
		const p = post;
		if (!p || !session.esAutor(p.author_id) || reactors) return;
		void reactionsApi
			.reactors(p.id)
			.then((r) => {
				reactors = r.reactors ?? null;
			})
			.catch(() => {});
	});
	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (igual que FeedCard).
	const masVerbos = () => {
		if (!post) return;
		const extras = verbsForPost(post).slice(2);
		if (extras.length > 0) void toggleResponse(extras[0]);
	};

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
	};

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
	};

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
	};

	// Propósito: silenciar al autor (no autores); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!post || !(await requireSession())) return;
		try {
			await worldApi['silenciarA'](post.author_username);
			toast.show('success', `Silenciaste a @${post.author_username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		}
	};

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
	};
</script>

<section
	bind:this={detailSection}
	aria-label="Detalle expandido de la posta"
	class="detalle-inline"
	aria-busy={detail.getLoading()}
>
	{#if noDisponible && !detail.getLoading()}
		<ResourceUnavailable />
	{:else if detail.getLoading() && !post}
		<!-- UI-56: skeleton estable del tamaño final: reserva altura para
		     que el montaje diferido no colapse ni mueva el scroll. -->
		<div class="detalle-skel" aria-hidden="true">
			<div class="skel-foto"></div>
			<div class="skel-lin"></div>
			<div class="skel-lin corta"></div>
		</div>
	{:else}
		<EstadoVista
			cargando={detail.getLoading()}
			error={detailError && detailError.status !== 404
				? (detailError.message ?? ERRORES.carga)
				: null}
			vacio={!post}
			titleVacio="Esta posta ya no existe"
			textVacio="Capaz se borró, venció o el enlace está mal."
			etiquetaActionVacio="Colapsar"
			onactionVacio={onClose}
			onreintentar={() => detail.reload()}
		>
			{#if post}
				<div class="flex justify-end">
					<Button variant="ghost" size="sm" onclick={onClose}>Colapsar</Button>
				</div>
				<article class="mx-auto w-full" aria-label="Posta completa">
					<PostNote
						{post}
						size="completo"
						saved={post.guardada}
						isDeleting={deleting}
						{isMine}
						{myResponses}
						{counts}
						verbLabels={etiquetaVerbo}
						{meetupText}
						onRespond={(t) => void toggleResponse(t)}
						onMore={masVerbos}
						onSave={() => void savePost()}
						onShare={() => void shareNative()}
						onMute={() => void muteAuthor()}
						onReport={() => reportRef?.abrir()}
						onEdit={() => void goto(`/postas/${post.id}/editar`)}
						onDelete={() => void deletePost()}
						onAuthor={() => void goto(`/user/${post.author_username}`)}
						{reactionCounts}
						{reactionMine}
						reactionReactors={reactors}
						onToggleReaction={(e) => void toggleReaction(e)}
					/>
				</article>

				<nav aria-label="Secciones de la posta" class="mt-4 flex border-y border-ink-200">
					<button
						type="button"
						class="min-h-[44px] flex-1 text-body font-semibold {tab === 'comentarios'
							? 'underline'
							: ''}"
						aria-pressed={tab === 'comentarios'}
						onclick={() => (tab = 'comentarios')}>Comentarios</button
					>
					<button
						type="button"
						class="min-h-[44px] flex-1 text-body font-semibold {tab === 'metricas'
							? 'underline'
							: ''}"
						aria-pressed={tab === 'metricas'}
						onclick={() => (tab = 'metricas')}>Métricas</button
					>
					<button
						type="button"
						class="min-h-[44px] flex-1 text-body font-semibold {tab === 'mas' ? 'underline' : ''}"
						aria-pressed={tab === 'mas'}
						onclick={() => (tab = 'mas')}>Más</button
					>
				</nav>

				{#if tab === 'comentarios'}
					<div class="mt-4 flex w-full flex-col" aria-label="Comentarios" data-post-id={post.id}>
						<PostChat {post} hideTitle colapsable={false} onchange={() => detail.reload()} />
					</div>
				{:else if tab === 'metricas'}
					<section class="mt-4 border border-ink-200 bg-paper-raised p-3" aria-label="Métricas">
						<h2 class="font-display text-base font-semibold text-ink-900">Métricas</h2>
						<PostMetrics
							comments={post.n_mensajes ?? 0}
							views={post.vistas ?? 0}
							reactions={reactionCounts}
							responseCounts={counts}
						/>
						<SeenViewers {viewers} />
					</section>
				{:else}
					<div class="mt-4 flex w-full flex-col gap-4" aria-label="Más">
						<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Acciones extra">
							<h2 class="font-display text-base font-semibold text-ink-900">Más</h2>
							<div class="mt-2 flex flex-col gap-1">
								{#if isMine && !post.resolved}
									<button
										type="button"
										class="min-h-[44px] text-left text-body font-semibold text-ink-700 hover:underline"
										onclick={() => void resolvePost()}>{verboResolver(post.categoria)}</button
									>
								{:else}
									<p class="text-body text-ink-600">
										Sin acciones extra: todo está en el menú «···» y en el autor.
									</p>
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
			{/if}
		</EstadoVista>
	{/if}
</section>

<style>
	.detalle-inline {
		margin-top: 0.75rem;
		border-top: 1px solid var(--color-ink-200);
		padding-top: 0.75rem;
		/* UI-56: altura mínima estable durante la carga diferida. */
		min-height: 320px;
		content-visibility: auto;
		contain-intrinsic-size: auto 480px;
	}
	/* UI-56: skeleton del tamaño final (sin frames vacíos). */
	.detalle-skel {
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper-raised);
		padding: 12px;
		min-height: 320px;
	}
	.skel-foto,
	.skel-lin {
		background: linear-gradient(
			90deg,
			var(--color-ink-200) 25%,
			var(--color-ink-100) 50%,
			var(--color-ink-200) 75%
		);
		background-size: 200% 100%;
		animation: skel-pulso 1.2s ease-in-out infinite;
	}
	.skel-foto {
		aspect-ratio: 4 / 3;
	}
	.skel-lin {
		height: 12px;
		margin-top: 8px;
	}
	.skel-lin.corta {
		width: 70%;
	}
	@keyframes skel-pulso {
		from {
			background-position: 200% 0;
		}
		to {
			background-position: -200% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.skel-foto,
		.skel-lin {
			animation: none;
		}
	}
</style>
