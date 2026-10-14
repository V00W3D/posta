<!--
TYPE: Functional
ROLE: Modal de detalle del feed (POST-10 + región POST-13)
RESPONSIBILITY: Composición del detalle de una posta dentro de su tarjeta del feed
MAIN OPERATION: Carga GET /postas/:id y dibuja PostNote completo + navbar [Comentarios | Métricas | Más]; el detalle vive en el modal del "···" de PostNote
-->
<script lang="ts">
	/**
	 * @component PostExpandido
	 * @description Composición del detalle en modal (POST-10): la misma
	 *              composición de routes/postas/[id] — posta completo,
	 *              detalles, conversación y lateral — montada dentro de la
	 *              tarjeta del feed. No cambia la lógica del detalle.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postsApi, responsesApi, reactionsApi } from '$lib/features/posts/api';
	import { createReactions, type Reactors, resolveWithReceipt } from '$lib/features/posts';
	import {watchSeen} from '$lib/features/posts/seenObserver';
	import { VERB_LABELS, verboResolver } from '$lib/domain/post';
	import {buildResponsePayload, loginRedirect} from '$lib/features/posts/detail';
	import { startChat } from '$lib/features/messages';
	import {encuentroFijadoDe} from '$lib/features/posts/conversation';
	import { isCanalVerb } from '$lib/domain/post';
	import { session } from '$lib/stores.svelte';
	import PostNote from '$lib/features/posts/PostNote.svelte';
	import { ERRORES, invalidVerbFor } from '$lib/voz/messages';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Botonera from '$lib/design-system/primitives/Botonera.svelte';
	import GaleriaFotos from '$lib/features/posts/GaleriaFotos.svelte';
	import { imageUrls } from '$lib/contracts/doc';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { ResourceUnavailable } from '$lib/features/errores';
	import PostChat from '$lib/features/posts/PostChat.svelte';
	import AttendeeList from '$lib/features/posts/AttendeeList.svelte';
	import OfferList from '$lib/features/posts/OfferList.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import {shareUrl} from '$lib/features/posts/share';
	import { toast } from '$lib/stores.svelte';
	import { worldApi } from '$lib/features/world';
	import { classifyError } from '$lib/features/errores';
import { shortTitle, extractText } from '$lib/contracts/doc';
import { CompartirModal } from '$lib/features/ventanas';
import { AuthorCard } from '$lib/features/world';
	let cardOpen = $state(false);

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
	const reacciones = createReactions(() => post?.id ?? null, {
		requireSession: () => requireSession(),
		avisar: () => onChange?.()
	});
	const reactionCounts = $derived(reacciones.counts());
	const reactionMine = $derived(reacciones.mias());
	let reactors = $state<Reactors | null>(null);
	let detailSection = $state<HTMLElement | null>(null);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let reportModal = $state(false);
	let deleting = $state(false);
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
			reacciones.sincronizar({ ...(post.reacciones ?? {}) }, [...(post.my_reactions ?? [])]);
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

	// Propósito: exige sesión para actuar; sin sesión va a /login con redirect al modal.
	const requireSession = async (): Promise<boolean> => {
		if (session.isAuthenticated() || !post) return true;
		await goto(loginRedirect(post.id));
		return false;
	};

	// Propósito: toggle de adhesión con sesión (misma lógica del detalle).
	const toggleResponse = async (type: string) => {
		if (!post || !(await requireSession())) return;
		const payload = buildResponsePayload(type, post.canal, undefined, isCanalVerb);
		if ('error' in payload) {
			toast.show('error', payload.error);
			return;
		}
		if (!isCanalVerb(post.canal, type)) {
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
			toast.error(e, 'registrar');
		}
	};

	// Propósito: toggle de reacción con sesión (misma lógica de adhesión).
	const toggleReaction = (emoji: string): Promise<void> => reacciones.alternar(emoji);

	// Propósito: visto realista (POST-16): tras 3s visible con sesión se
	// registra una sola vez por detalle; sin sesión no se registra nada.
	$effect(() => {
		const element = detailSection;
		if (!element) return;
		return watchSeen(element, postId);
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
	// Propósito: guardar idempotente con sesión.
	const savePost = async () => {
		if (!post || !(await requireSession())) return;
		try {
			if (post.guardada) await postsApi.desguardar(post.id);
			else await postsApi.guardar(post.id);
			post.guardada = !post.guardada;
			onChange?.();
		} catch (e) {
			toast.error(e, 'guardar');
		}
	};

	// Propósito: resolver idempotente del autor; ante éxito recarga el detalle.
	const resolvePost = async () => {
		if (!post) return;
		try {
			await resolveWithReceipt(post);
			toast.show('success', `${verboResolver(post.canal)} — listo`);
			await detail.reload();
			onChange?.();
		} catch (e) {
			toast.error(e, 'resolver');
		}
	};

	// Propósito: borrar con confirmación modal y colapsar (solo autor).
	const deletePost = async () => {
		if (!post) return;
		const ok = await confirmDialog
			.request({
				title: 'Borrar post',
				message: `¿Borrar «${shortTitle(post.doc)}»? Esta acción no se puede deshacer.`,
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		deleting = true;
		try {
			await postsApi.borrar(post.id);
			toast.show('success', 'Publicación borrada');
			onChange?.();
			onClose();
		} catch (e) {
			deleting = false;
			toast.error(e, 'borrar');
		}
	};

	// Propósito: silenciar al autor (no autores); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!post || !(await requireSession())) return;
		try {
			await worldApi['silenciarA'](post.author_username);
			toast.show('success', `Silenciaste a @${post.author_username}`);
		} catch (e) {
			toast.error(e, 'silenciar.');
		}
	};

	// Propósito: ofertar con monto en venta ajena charlable (igual que FeedCard).
	// Sin sesión deriva a /login con retorno al modal.
	let offerOpen = $state(false);
	let offerAmount = $state('');
	let canOffer = $derived(post ? post.canal === 'mercado' && !isMine && post.flex_price === true && post.disponible !== false && !post.resolved : false);
	const openOffer = () => {
		offerAmount = '';
		offerOpen = true;
	};
	const sendOffer = async () => {
		if (!post || !(await requireSession())) return;
		offerOpen = false;
		try {
			await responsesApi.adherir(post.id, 'ofrecer', offerAmount.trim() || undefined);
			if (!myResponses.includes('ofrecer')) myResponses = [...myResponses, 'ofrecer'];
			counts = { ...counts, 'ofrecer': (counts['ofrecer'] ?? 0) + 1 };
			onChange?.();
		} catch (e) {
			toast.error(e, 'registrar');
		}
	};

	// Propósito: compartir abre el modal con vista previa, enlace y Copiar.
	let shareOpen = $state(false);
</script>

<Modal open={true} ancho="panoramica" title={post ? `Publicación de @${post.author_username}` : 'Publicación'} onclose={onClose}>
	<div bind:this={detailSection} aria-busy={detail.getLoading()}>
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
			titleVacio="Esta publicación ya no existe"
			textVacio="Capaz se borró, venció o el enlace está mal."
			etiquetaActionVacio="Cerrar"
			onactionVacio={onClose}
			onreintentar={() => detail.reload()}
		>
			{#if post}
				{@const fotos = imageUrls(post.doc)}
				<div class="detalle-cols">
					{#if fotos.length > 0}
						<div class="detalle-foto">
							<GaleriaFotos photos={fotos} title={shortTitle(post.doc)} />
						</div>
					{/if}
				<article class="mx-auto w-full" aria-label="Publicación completa">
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
						onOffer={canOffer ? () => openOffer() : undefined}
						onSave={() => void savePost()}
						onShare={() => (shareOpen = true)}
						onMute={() => void muteAuthor()}
						onReport={() => reportRef?.abrir()}
						onEdit={() => void goto(`/postas/${post.id}/editar`)}
						onDelete={() => void deletePost()}
						onResolve={isMine && !post.resolved ? () => void resolvePost() : undefined}
						resolveLabel={verboResolver(post.canal)}
						onAuthor={() => (cardOpen = true)}
						{reactionCounts}
						{reactionMine}
						reactionReactors={reactors}
						onToggleReaction={(e) => void toggleReaction(e)}
					sinFotos={fotos.length > 0}
					onCharlar={post.canal === 'mercado' ? () => void startChat(post) : undefined}
					/>
					</article>
				</div>

					{#if post.canal !== 'mercado' && post.canal !== 'eventos'}
					<div class="mt-4 flex w-full flex-col" aria-label="Comentarios" data-post-id={post.id}>
						<PostChat {post} hideTitle colapsable={false} onchange={() => detail.reload()} />
					</div>
					{/if}
					{#if post.canal === 'eventos' && isMine}
					<div class="mt-4 flex w-full flex-col">
						<AttendeeList postId={post.id} />
					</div>
					{/if}
					{#if post.canal === 'mercado' && isMine}
					<div class="mt-4 flex w-full flex-col">
						<OfferList postId={post.id} />
					</div>
					{/if}

				<ReportarModal
					bind:this={reportRef}
					bind:open={reportModal}
					objectType="posta"
					objectId={post.id}
					titulo="Reportar post"
				/>
				<CompartirModal
					bind:open={shareOpen}
					preview={post ? shortTitle(post.doc) : ''}
					excerpt={post ? extractText(post.doc) : ''}
					enlace={post ? shareUrl(post.id) : ''}
				/>
				<Modal bind:open={offerOpen} title="¿Cuánto ofrecés?">
					<Input bind:value={offerAmount} label="Monto" inputmode="decimal" placeholder="Número mayor a 0, hasta 2 decimales" />
					{#snippet pie()}
						<Botonera confirmar="Ofrecer" deshabilitado={!offerAmount.trim()} onconfirmar={() => void sendOffer()} oncancelar={() => (offerOpen = false)} />
					{/snippet}
				</Modal>
				{#if post}
					<AuthorCard username={post.author_username} bind:open={cardOpen} />
				{/if}
			{/if}
		</EstadoVista>
	{/if}
	</div>
</Modal>

<style>
	.detalle-cols {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	@media (min-width: 768px) {
		.detalle-cols {
			flex-direction: row;
		}
		.detalle-cols > .detalle-foto {
			flex: 0 0 50%;
			min-width: 0;
		}
		.detalle-cols > article {
			flex: 1;
			min-width: 0;
		}
	}
	/* UI-56: skeleton del tamaño final (sin frames vacíos). */
	.detalle-skel {
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper-raised);
		padding: 12px;
		min-height: 320px;
	}
	/* UI-56: .skel-foto/.skel-lin salen de app.css (shimmer global compartido). */
</style>
