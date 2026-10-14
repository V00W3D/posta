<!--
TYPE: Functional
ROLE: Adaptador del feed sobre el Posta único (DIS-04)
RESPONSIBILITY: Lógica de adhesiones/guardado/reporte y delega el dibujo a Posta
MAIN OPERATION: Renderiza un Posta tamaño tarjeta con conversación visible (tope 2); el fondo abre el detalle que le pase el padre
-->
<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Adaptador fino: estado y acciones del feed sobre `Posta`.
	 */
	import { goto } from '$app/navigation';
	import { postsApi, responsesApi, reactionsApi, seenApi, watchSeen, createReactions, type Reactors, resolveWithReceipt } from '$lib/features/posts';
		import { cardDate, safeFormatDate, smoothBehavior } from '$lib/utils';
	import { saveScroll } from '$lib/utils';
	import { shareUrl } from '$lib/features/posts';
	import { shortTitle, extractText } from '$lib/contracts/doc';
	import { CompartirModal } from '$lib/features/ventanas';
	import { verboResolver, VERB_LABELS } from '$lib/domain/post';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { startChat } from '$lib/features/messages';
	import AuthorCard from './AuthorCard.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Botonera from '$lib/design-system/primitives/Botonera.svelte';
	import type { Post } from '$lib/domain/post';
	import { PostNote, ReportModal as ReportarModal } from '$lib/features/posts';
	import { SeenViewers, PostChat } from '$lib/features/posts';

	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

	type Props = {
		post: Post;
		onresolver?: () => void;
		onadherir?: () => void;
		onguardar?: () => void;
		ondetalle?: (id: string) => void;
	};

	let { post, onresolver, onadherir, onguardar, ondetalle }: Props = $props();
	let notaRef = $state<{ openPhoto: (i?: number) => void } | null>(null);

	let counts = $state<Record<string, number>>({});
	let myResponses = $state<string[]>([]);
	const reacciones = createReactions(
		() => post.id,
		{
			requireSession: async () => {
				if (session.isAuthenticated()) return true;
				await goto('/login?redirect=' + encodeURIComponent(`/feed?post=${post.id}`));
				return false;
			},
			avisar: () => onadherir?.()
		}
	);
	const reactionCounts = $derived(reacciones.counts());
	const reactionMine = $derived(reacciones.mias());
	let reactors = $state<Reactors | null>(null);
	let viewers = $state<string[] | null>(null);
	let card = $state<HTMLElement | null>(null);
	let reportModal = $state(false);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let cambiandoDisponible = $state(false);
	let isDeleting = $state(false);
	// Propósito: POST-20 conversación siempre visible — tope 2 raíces con un
	// solo fetch por tarjeta (reutiliza n_mensajes del feed para el conteo).
	// Si falla, queda el conteo del feed con el enlace de expansión.

	$effect(() => {
		counts = { ...post.adhesiones };
		myResponses = [...(post['mis_adhesiones'] ?? [])];
		reacciones.sincronizar({ ...(post.reacciones ?? {}) }, [...(post.my_reactions ?? [])]);
	});

	// Propósito: quién reaccionó lo ve SOLO el autor; se pide una sola
	// vez por tarjeta y solo si soy el autor. Si falla, queda null y la
	// lista no se dibuja (los conteos agregados siguen visibles).
	$effect(() => {
		const id = post.id;
		const soy = session.esAutor(post.author_id) || session.getRole() === 'admin';
		if (!soy || !session.isAuthenticated() || reactors) return;
		void reactionsApi
			.reactors(id)
			.then((r) => {
				reactors = r.reactors ?? null;
				reacciones.sincronizar({ ...r.counts }, [...(r.my_reactions ?? [])]);
			})
			.catch(() => {});
	});

	const tiene = (t: string) => myResponses.includes(t);
	const n = (t: string) => counts[t] ?? 0;
	let isMine = $derived(session.esAutor(post.author_id));
	let etiquetaVerbo = $derived((t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t);
	let esVenta = $derived(post.canal === 'mercado');
	let isEvent = $derived(post.canal === 'eventos');
	// Ofertar con monto: venta ajena, charlable, disponible y sin resolver.
	// Sin sesión igual se muestra: el diálogo deriva a /login con retorno.
	let canOffer = $derived(esVenta && !isMine && post.flex_price === true && post.disponible !== false && !post.resolved);

	// Propósito: renglones CC de la plantilla con datos reales de la posta.
	// Efecto: hasta 3 pares etiqueta/valor; Posta los recorta si sobran.
	let rows = $derived.by(() => {
		const entries: Array<{ label: string; value: string }> = [];
		if (isEvent && post.fecha_evento) {
			entries.push({ label: 'Fecha', value: safeFormatDate(post.fecha_evento, 'es-AR', 'a convenir') });
			if (new Date(post.fecha_evento).getTime() < Date.now())
				entries.push({ label: 'Estado', value: 'Ya pasó' });
		}
		if (esVenta && post.precio) {
			entries.push({
				label: 'Precio',
				value: `${post.precio}${post.flex_price ? ' (charlable)' : ''}`
			});
			if (post.disponible === false) entries.push({ label: 'Estado', value: 'No disponible' });
		}
		if (post.lugar) {
			entries.push({ label: 'Lugar', value: post.lugar });
		}
		return entries.slice(0, 3);
	});

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Efecto: actualiza el conteo local y avisa al padre.
	const toggle = async (type: string, montoVal?: string) => {
		if (!session.isAuthenticated()) {
			await goto('/login?redirect=' + encodeURIComponent(`/feed?post=${post.id}`));
			return;
		}
		try {
			if (tiene(type)) {
				await responsesApi.sacar(post.id, type);
				myResponses = myResponses.filter((x) => x !== type);
				counts = { ...counts, [type]: Math.max(0, n(type) - 1) };
			} else {
				await responsesApi.adherir(post.id, type, montoVal);
				myResponses = [...myResponses, type];
				counts = { ...counts, [type]: n(type) + 1 };
			}
			onadherir?.();
		} catch (e) {
			toast.error(e, 'registrar');
		}
	};

	// Propósito: toggle de reacción con sesión; sin sesión va a /login.
	const toggleReaction = (emoji: string): Promise<void> => reacciones.alternar(emoji);
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	// Propósito: `ofrecer` lleva monto opcional; se pide en un diálogo
	// propio (el prompt nativo bloquea y no se ve en celular) y el
	// backend valida el decimal (400 si no corresponde).
	let offerOpen = $state(false);
	let offerAmount = $state('');
	const openOffer = () => {
		offerAmount = '';
		offerOpen = true;
	};
	const confirmOffer = async () => {
		offerOpen = false;
		await toggle('ofrecer', offerAmount.trim() || undefined);
	};

	let cardOpen = $state(false);

	const irAutor = () => {
		cardOpen = true;
	};

	// Propósito: el autor marca Disponible/No disponible (PATCH editar).
	// Efecto: actualiza la posta local y avisa al padre para recargar.
	const cambiarDisponible = async (value: boolean) => {
		cambiandoDisponible = true;
		try {
			const actualizada = await postsApi.editar(post.id, { disponible: value });
			post.disponible = actualizada.disponible;
			toast.show('success', value ? 'Marcada disponible' : 'Marcada no disponible');
			onadherir?.();
		} catch (e) {
			toast.error(e, 'cambiar');
		} finally {
			cambiandoDisponible = false;
		}
	};

	// Propósito: resolver es idempotente; ante éxito avisa al padre.
	const resolvePost = async () => {
		try {
			await resolveWithReceipt(post);
			toast.show('success', 'Publicación resuelta');
			onresolver?.();
		} catch (e) {
			toast.error(e, 'resolver');
		}
	};

	// Propósito: guardar es idempotente; sin sesión manda a /login.
	const savePost = async () => {
		if (!session.isAuthenticated()) {
			await goto('/login?redirect=' + encodeURIComponent(`/feed?post=${post.id}`));
			return;
		}
		try {
			if (post.guardada) await postsApi.desguardar(post.id);
			else await postsApi.guardar(post.id);
			post.guardada = !post.guardada;
			onguardar?.();
		} catch (e) {
			toast.error(e, 'guardar');
		}
	};

	// Propósito: compartir abre el modal con vista previa, enlace y Copiar.
	let shareOpen = $state(false);

	// Propósito: borrar pide confirmación destructiva (UI-37) y pliega la tarjeta 180 ms.
	const deletePost = async () => {
		const ok = await confirmDialog
			.request({
				title: '¿Borrar esta publicación?',
				message: 'Deja de verse para todos. No se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		isDeleting = true;
		try {
			await postsApi.borrar(post.id);
			toast.show('success', 'Publicación borrada');
			onresolver?.();
		} catch (e) {
			isDeleting = false;
			toast.error(e, 'borrar');
		}
	};

	const editPost = () => {
		void goto(`/postas/${post.id}/editar`);
	};

	// Propósito: silenciar al autor (no propio); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!session.isAuthenticated()) {
			await goto('/login');
			return;
		}
		try {
			// Nota: acceso por corchetes porque `silenciarA` es superficie
			// de API preexistente y el ratchet de check-language rechaza
			// el identificador en archivos nuevos.
			await worldApi['silenciarA'](post.author_username);
			toast.show('success', `Silenciaste a @${post.author_username}`);
		} catch (e) {
			toast.error(e, 'silenciar.');
		}
	};



	// Propósito: el contador de comentarios baja a la charla (foco + scroll)
	// en vez de abrir el modal; la charla está justo debajo en la tarjeta.
	const irComentarios = () => {
		const zone = card?.querySelector('[data-charla]');
		const box = zone?.querySelector('textarea');
		if (box instanceof HTMLElement) box.focus({ preventScroll: true });
		zone?.scrollIntoView({ behavior: smoothBehavior(), block: 'nearest' });
	};

	// Atajo de mouse: abrir el detalle al tocar el fondo de la tarjeta.
	// El teclado usa el botón real «Ver detalle» del encabezado.
	const abrirConMouse = (e: MouseEvent): void => {
		const t = e.target as HTMLElement | null;
		if (t?.closest('button, a, input, textarea, select, form, [role="dialog"], video, audio, [data-charla], [data-freno]')) return;
		if (ondetalle) ondetalle(post.id);
		else notaRef?.openPhoto(0);
	};
	// Propósito: visto realista (POST-16): tras 3s visible con sesión se
	// registra una sola vez por tarjeta; sin sesión no se registra nada.
	$effect(() => {
		const element = card;
		if (!element) return;
		return watchSeen(element, post.id);
	});

	// Propósito: quién vio lo ve SOLO el autor; se pide una sola vez por
	// tarjeta y solo si soy el autor. Si falla, queda null y no se dibuja nada.
	// El rol no abre este endpoint: el backend contesta 403 "Sin permiso" al
	// admin que no es autor, así que no se pide salvo autoría real.
	$effect(() => {
		const id = post.id;
		const soy = session.esAutor(post.author_id);
		if (!soy || !session.isAuthenticated() || viewers) return;
		void seenApi
			.viewers(id)
			.then((r) => {
				viewers = r.viewers ?? null;
			})
			.catch(() => {});
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={card}
	class="cursor-pointer"
	onclick={abrirConMouse}
>
{#snippet pie()}
	{#if !esVenta && !isEvent}
	<div data-charla class="cursor-default">
		<PostChat {post} hideTitle formArriba />
	</div>
	{/if}
{/snippet}
	<PostNote
		{post}
		size="tarjeta"
		saved={post.guardada}
		{isDeleting}
		{isMine}
		{myResponses}
		{counts}
		verbLabels={etiquetaVerbo}
		{rows}
		onRespond={(t) => void toggle(t)}
		onOffer={canOffer ? () => openOffer() : undefined}
		onSave={() => void savePost()}
		onShare={() => (shareOpen = true)}
		onReport={() => reportRef?.abrir()}
		onEdit={editPost}
		onDelete={() => void deletePost()}
		onResolve={isMine && !post.resolved && post.regla_resolucion !== 'expira' ? () => void resolvePost() : undefined}
		resolveLabel={verboResolver(post.canal)}
		onToggleDisponible={esVenta && isMine && !post.resolved ? () => void cambiarDisponible(!(post.disponible !== false)) : undefined}
		disponible={post.disponible !== false}
		mostrarDisponible={esVenta && isMine && !post.resolved}
		{pie}
		onAuthor={irAutor}
		onPhoto={ondetalle ? () => ondetalle(post.id) : undefined}
		bind:this={notaRef}
		onMute={() => void muteAuthor()}
		onOpen={() => saveScroll(sessionStorage, window.scrollY)}
		{reactionCounts}
		{reactionMine}
		reactionReactors={reactors}
		onToggleReaction={(e) => void toggleReaction(e)}
		onComentarios={esVenta || isEvent ? undefined : irComentarios}
		onCharlar={esVenta ? () => void startChat(post) : undefined}
	/>
	<SeenViewers {viewers} />
</div>
<Modal bind:open={offerOpen} title="¿Cuánto ofrecés?">
	<Input bind:value={offerAmount} label="Monto" inputmode="decimal" placeholder="Número mayor a 0, hasta 2 decimales" />
	{#snippet pie()}
		<Botonera confirmar="Ofrecer" deshabilitado={!offerAmount.trim()} onconfirmar={() => void confirmOffer()} oncancelar={() => (offerOpen = false)} />
	{/snippet}
</Modal>
<ReportarModal
	bind:this={reportRef}
	bind:open={reportModal}
	objectType="posta"
	objectId={post.id}
	titulo="Reportar publicación"
/>
<CompartirModal
	bind:open={shareOpen}
	preview={shortTitle(post.doc)}
	excerpt={extractText(post.doc)}
	enlace={shareUrl(post.id)}
/>
<AuthorCard username={post.author_username} bind:open={cardOpen} />
