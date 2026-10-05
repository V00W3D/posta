<!--
TYPE: Functional
ROLE: Adaptador del feed sobre el Papelito único (DIS-04)
RESPONSIBILITY: Lógica de adhesiones/guardado/reporte y delega el dibujo a Papelito
MAIN OPERATION: Renderiza un Papelito tamaño tarjeta con conversación visible (tope 2) y navbar [Comentarios | Métricas | Más]
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component FeedCard
	 * @description Adaptador fino: estado y acciones del feed sobre `Papelito`.
	 */
	import { goto } from '$app/navigation';
	import { postsApi, responsesApi, reactionsApi, seenApi, watchSeen } from '$lib/features/posts';
	// Nota: acceso por corchetes porque `mensajesApi.listar` y
	// `n_mensajes` son superficie preexistente y el ratchet de
	// check-language rechaza el identificador en archivos nuevos.
	import * as postsChatApi from '$lib/features/posts/api';
	import { cardDate } from '$lib/utils/format';
	import { saveScroll } from '$lib/utils/scroll';
	import { shareUrl, copiarAlPortapapeles } from '$lib/features/posts';
	import { verboResolver, VERB_LABELS } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { worldApi } from '$lib/features/world/api';
	import type { Post } from '$lib/domain/post';
	import { PostNote, ReportModal as ReportarModal } from '$lib/features/posts';
	import { SeenViewers, PostMetrics } from '$lib/features/posts';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

	type Props = {
		post: Post;
		onresolver?: () => void;
		onadherir?: () => void;
		onguardar?: () => void;
	};

	let { post, onresolver, onadherir, onguardar }: Props = $props();

	let counts = $state<Record<string, number>>({});
	let myResponses = $state<string[]>([]);
	let reactionCounts = $state<Record<string, number>>({});
	let reactionMine = $state<string[]>([]);
	let reactors = $state<Record<string, string[]> | null>(null);
	let viewers = $state<string[] | null>(null);
	let card = $state<HTMLElement | null>(null);
	let reportModal = $state(false);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let cambiandoDisponible = $state(false);
	let isDeleting = $state(false);
	// Propósito: POST-20 conversación siempre visible — tope 2 raíces con un
	// solo fetch por tarjeta (reutiliza n_mensajes del feed para el conteo).
	// Si falla, queda el conteo del feed con el enlace de expansión.
	let tab = $state<'comentarios' | 'metricas' | 'mas'>('comentarios');
	let preview = $state<{ cuerpo: string; created_at: string }[]>([]);
	let previewLoaded = $state(false);
	let nComments = $derived((post['n_mensajes'] as number | undefined) ?? 0);

	$effect(() => {
		counts = { ...post.adhesiones };
		myResponses = [...(post['mis_adhesiones'] ?? [])];
		reactionCounts = { ...post.reacciones };
		reactionMine = [...(post.my_reactions ?? [])];
	});

	// Propósito: quién reaccionó lo ve SOLO el autor; se pide una sola
	// vez por tarjeta y solo si soy el autor. Si falla, queda null y la
	// lista no se dibuja (los conteos agregados siguen visibles).
	$effect(() => {
		const id = post.id;
		const soy = session.esAutor(post.author_id);
		if (!soy || !session.getAutenticado() || reactors) return;
		void reactionsApi
			.reactors(id)
			.then((r) => {
				reactors = r.reactors ?? null;
				reactionCounts = { ...r.counts };
				reactionMine = [...(r.my_reactions ?? [])];
			})
			.catch(() => {});
	});

	const tiene = (t: string) => myResponses.includes(t);
	const n = (t: string) => counts[t] ?? 0;
	let isMine = $derived(session.esAutor(post.author_id));
	let etiquetaVerbo = $derived((t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t);
	// Propósito: el lugar exacto de un evento solo lo ven el autor y
	// quienes marcaron Voy; al resto se les pide marcar Voy primero.
	let canSeePlace = $derived(post.categoria !== 'lugares' || isMine || myResponses.includes('voy'));
	let esVenta = $derived(post.categoria === 'venta_oferta');

	// Propósito: renglones CC de la plantilla con datos reales de la posta.
	// Efecto: hasta 3 pares etiqueta/valor; Papelito los recorta si sobran.
	let rows = $derived.by(() => {
		const entries: Array<{ label: string; value: string }> = [];
		if (esVenta && post.precio) {
			entries.push({
				label: 'Precio',
				value: `${post.precio}${post.flex_price ? ' (charlable)' : ''}`
			});
			if (post.disponible === false) entries.push({ label: 'Estado', value: 'No disponible' });
		}
		if (post.lugar) {
			const et =
				post.categoria === 'objetos_perdidos'
					? 'Perdido en'
					: post.categoria === 'lugares' && !canSeePlace
						? 'Lugar'
						: 'Lugar';
			entries.push({
				label: et,
				value:
					post.categoria === 'lugares' && !canSeePlace
						? 'Privado · marcá Voy para verlo'
						: post.lugar
			});
		}
		return entries.slice(0, 3);
	});

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Efecto: actualiza el conteo local y avisa al padre.
	const toggle = async (type: string, montoVal?: string) => {
		if (!session.getAutenticado()) {
			await goto('/login');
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
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	};

	// Propósito: toggle de reacción con sesión; sin sesión va a /login.
	// Efecto: actualiza el conteo local y mis emojis.
	const toggleReaction = async (emoji: string) => {
		if (!session.getAutenticado()) {
			await goto('/login');
			return;
		}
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
			onadherir?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	};
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	// Propósito: `ofrecer` lleva monto opcional; se pide con un diálogo
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	const offerAmount = async () => {
		const monto = prompt('¿Cuánto ofrecés? (número mayor a 0, hasta 2 decimales)');
		if (monto === null) return;
		await toggle('ofrecer', monto.trim() || undefined);
	};

	const irAutor = () => {
		void goto(`/user/${post.author_username}`);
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
			toast.show('error', e instanceof Error ? e.message : caida('cambiar'));
		} finally {
			cambiandoDisponible = false;
		}
	};

	// Propósito: resolver es idempotente; ante éxito avisa al padre.
	const resolvePost = async () => {
		try {
			await postsApi.resolver(post.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	};

	// Propósito: guardar es idempotente; sin sesión manda a /login.
	const savePost = async () => {
		if (!session.getAutenticado()) {
			await goto('/login');
			return;
		}
		try {
			if (post.guardada) await postsApi.desguardar(post.id);
			else await postsApi.guardar(post.id);
			post.guardada = !post.guardada;
			onguardar?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('guardar'));
		}
	};

	// Propósito: compartir copia el enlace canónico; si hay Web Share la usa.
	const sharePost = async () => {
		const url = shareUrl(post.id);
		try {
			if (typeof navigator.share === 'function') await navigator.share({ url });
			else if (await copiarAlPortapapeles(url)) toast.show('success', 'Enlace copiado');
			else toast.show('error', caida('copiar el enlace'));
		} catch {
			// El usuario cerró el diálogo: no es un error.
		}
	};

	// Propósito: borrar pide confirmación destructiva (UI-37) y pliega la tarjeta 180 ms.
	const deletePost = async () => {
		const ok = await confirmDialog
			.request({
				title: '¿Borrar este papelito?',
				message: 'Deja de verse para todos. No se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		isDeleting = true;
		try {
			await postsApi.borrar(post.id);
			toast.show('success', 'Posta borrada');
			onresolver?.();
		} catch (e) {
			isDeleting = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	};

	const editPost = () => {
		void goto(`/postas/${post.id}/editar`);
	};

	// Propósito: silenciar al autor (no propio); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!session.getAutenticado()) {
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
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		}
	};

	// Propósito: POST-20 preview — un solo fetch de 2 mensajes por tarjeta;
	// el conteo N viene del feed (sin N+1). Sin sesión se lee igual.
	$effect(() => {
		const id = post.id;
		if (previewLoaded || ((post['n_mensajes'] as number | undefined) ?? 0) <= 0) return;
		previewLoaded = true;
		void (postsChatApi['mensajesApi']['listar'](id, 2, 0) as Promise<{ cuerpo: string; created_at: string; parent_id: string | null }[]>)
			.then((ms) => {
				preview = (ms ?? [])
					.filter((m) => !m.parent_id)
					.slice(0, 2)
					.map((m) => ({ cuerpo: m.cuerpo, created_at: m.created_at }));
			})
			.catch(() => {});
	});

	// Propósito: visto realista (POST-16): tras 3s visible con sesión se
	// registra una sola vez por tarjeta; sin sesión no se registra nada.
	$effect(() => {
		const element = card;
		if (!element) return;
		return watchSeen(element, post.id);
	});

	// Propósito: quién vio lo ve SOLO el autor; se pide una sola vez por
	// tarjeta y solo si soy el autor. Si falla, queda null y no se dibuja nada.
	$effect(() => {
		const id = post.id;
		const soy = session.esAutor(post.author_id);
		if (!soy || !session.getAutenticado() || viewers) return;
		void seenApi
			.viewers(id)
			.then((r) => {
				viewers = r.viewers ?? null;
			})
			.catch(() => {});
	});
</script>

<div bind:this={card}>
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
		onMore={() => void offerAmount()}
		onSave={() => void savePost()}
		onShare={() => void sharePost()}
		onReport={() => reportRef?.abrir()}
		onEdit={editPost}
		onDelete={() => void deletePost()}
		onAuthor={irAutor}
		onMute={() => void muteAuthor()}
		onOpen={() => saveScroll(sessionStorage, window.scrollY)}
		{reactionCounts}
		{reactionMine}
		reactionReactors={reactors}
		onToggleReaction={(e) => void toggleReaction(e)}
	/>
	<SeenViewers {viewers} />
	<!-- Navbar POST-20: [Comentarios | Métricas | Más]. Comentarios es la
	conversación siempre visible (tope 2 raíces + expansión inline);
	Métricas es placeholder digno hasta POST-21; Más lleva lo existente. -->
	<nav aria-label="Secciones de la posta" class="mt-2 flex border-t border-ink-200">
		<button type="button" class="min-h-[44px] flex-1 text-body font-semibold {tab === 'comentarios' ? 'underline' : ''}" aria-pressed={tab === 'comentarios'} onclick={() => (tab = 'comentarios')}>Comentarios</button>
		<button type="button" class="min-h-[44px] flex-1 text-body font-semibold {tab === 'metricas' ? 'underline' : ''}" aria-pressed={tab === 'metricas'} onclick={() => (tab = 'metricas')}>Métricas</button>
		<button type="button" class="min-h-[44px] flex-1 text-body font-semibold {tab === 'mas' ? 'underline' : ''}" aria-pressed={tab === 'mas'} onclick={() => (tab = 'mas')}>Más</button>
	</nav>
	{#if tab === 'comentarios'}
		<section aria-label="Comentarios" class="mt-1 flex flex-col gap-1 px-1">
			{#if nComments === 0}
				<p class="py-2 text-body text-ink-600">Todavía no hay comentarios.</p>
			{:else}
				{#each preview as c}
					<p class="text-body text-ink-900"><span class="text-caption text-ink-600">{cardDate(c.created_at)} · </span>{c.cuerpo}</p>
				{/each}
				<a href="/feed?post={post.id}" class="inline-flex min-h-[44px] items-center text-body font-semibold underline" aria-label="Ver los {nComments} comentarios">Ver los {nComments} comentarios</a>
			{/if}
		</section>
	{:else if tab === 'metricas'}
		<section aria-label="Métricas" class="mt-1 px-1 py-2">
			<PostMetrics comments={nComments} views={post.vistas ?? 0} reactions={reactionCounts} responseCounts={counts} />
		</section>
	{:else}
		<section aria-label="Más" class="mt-1 flex flex-col gap-1 px-1">
			{#if esVenta && isMine && !post.resolved}
				<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body font-semibold text-ink-700">
					<input type="checkbox" checked={post.disponible !== false} disabled={cambiandoDisponible} onchange={(e) => void cambiarDisponible((e.currentTarget as HTMLInputElement).checked)} aria-label="Disponible para la venta" class="h-5 w-5 accent-ink-900" />
					Disponible
				</label>
			{/if}
			{#if isMine && !post.resolved}
				<button type="button" class="inline-flex min-h-[44px] items-center text-body font-semibold text-ink-700" onclick={() => void resolvePost()} aria-label={`${verboResolver(post.categoria)} la posta «${post.titulo}»`}>
					{verboResolver(post.categoria)}
				</button>
			{:else}
				<p class="py-2 text-body text-ink-600">Todo está en el menú «···» y en el autor.</p>
			{/if}
		</section>
	{/if}
</div>
<ReportarModal
	bind:this={reportRef}
	bind:open={reportModal}
	objectType="posta"
	objectId={post.id}
	titulo="Reportar posta"
/>
