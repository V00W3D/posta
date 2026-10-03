<script lang="ts">
	/**
	 * @component PostaDetailPage
	 * @description Detalle por zonas (UI-08): AI Volver+migas / AD acciones;
	 *              CI papelito 560 / CC conversación 520 / CD lateral 320;
	 *              BI vacía / BC más del autor / BD parecidas. Celular en una
	 *              columna con barra de acciones pegajosa y campo sobre la nav.
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postsApi, adhesionesApi } from '$lib/features/posts/api';
	import { VERB_LABELS, verboResolver, verbsOf } from '$lib/domain/post';
	import { moreFromAuthor, crumbsOf, similarPosts, loginRedirect, responseRows, buildResponsePayload } from '$lib/features/posts/detail';
	import { encuentroFijadoDe } from '$lib/features/posts/conversation';
	import { isCategoryVerb } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import PostNote from '$lib/features/posts/PostNote.svelte';
	import { ERRORES, caida } from '$lib/voz/messages';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import { categorias } from '$lib/stores/categories.svelte';
	import { cargarLeaflet, iconoMarcador } from '$lib/features/map/leaflet';
	import { fechaPortada, formatoFechaSeguro } from '$lib/utils/format';
	import Masthead from '$lib/features/posts/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import PostDetails from '$lib/features/posts/PostDetails.svelte';
	import PostChat from '$lib/features/posts/PostChat.svelte';
	import BotonSeguir from '$lib/features/world/FollowButton.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import CompartirModal from '$lib/features/ventanas/CompartirModal.svelte';
	import { urlDeCompartir } from '$lib/features/posts/share';
	import { toast } from '$lib/stores/toast.svelte';
	import { worldApi } from '$lib/features/world/api';

	/** Id de la URL; la posta sale de GET /postas/:id (404 único: no existe, vencida o privada). */
	let id = $derived(page.params.id ?? '');
	const detail = createResource(() => postsApi.detalle(id));
	const feed = createResource(() => postsApi.listar());

	let post = $derived(detail.getData());
	let migas = $derived(post ? crumbsOf(post) : []);
	let feedData = $derived(feed.getData());
	let detailError = $derived(detail.getError());
	let masAutor = $derived(post && feedData ? moreFromAuthor(feedData, post) : []);
	let similares = $derived(post && feedData ? similarPosts(feedData, post) : []);

	let counts = $state<Record<string, number>>({});
	let myResponses = $state<string[]>([]);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let reportModal = $state(false);
	let deleting = $state(false);
	let menuMas = $state(false);
	let viewerPhoto = $state(false);
	let viewerTrigger: HTMLElement | null = null;
	let hojaCompartir = $state(false);
	let isMine = $derived(post ? session.esAutor(post.author_id) : false);
	let etiquetaVerbo = $derived(
		(t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t
	);
	// Propósito: meetup fijado del CD (UI-44): sale de los items de la posta.
	let meetup = $derived(post ? encuentroFijadoDe(post.items ?? [], []) : null);

	// Propósito: espejar counts/adhesiones de la posta cargada (mismo cableado que FeedCard).
	$effect(() => {
		if (post) {
			counts = { ...post.adhesiones };
			myResponses = [...(post.mis_adhesiones ?? [])];
		}
	});

	// Propósito: el visor atrapa el foco y Esc lo devuelve al disparador (UI-08).
	$effect(() => {
		if (!viewerPhoto) return;
		const nodo = document.getElementById('visor-foto');
		(viewerTrigger as HTMLElement | null)?.blur?.();
		nodo?.focus();
		const alTecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape') closeViewer();
		};
		document.addEventListener('keydown', alTecla);
		return () => document.removeEventListener('keydown', alTecla);
	});

	let mapEl: HTMLDivElement | null = $state(null);
	let map: { remove: () => void } | null = null;

	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		void detail.reload().then(() => void mountMap());
		void feed.reload();
	});

	// Propósito: si el id cambia sin remontar (navegación cliente), recarga
	// datos y remonta el mapa con cleanup del anterior.
	$effect(() => {
		const current = id;
		if (!current) return;
		map?.remove();
		map = null;
		void detail.reload().then(() => void mountMap());
	});

	onDestroy(() => map?.remove());

	// Propósito: exige sesión para actuar; sin sesión va a /login con redirect.
	const requireSession = async (): Promise<boolean> => {
		if (session.getAutenticado() || !post) return true;
		await goto(loginRedirect(post.id));
		return false;
	}

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Solo ofrece verbos de la categoría (UI-43); monto solo con `ofrecer`;
	// verbo inválido (400) se avisa bajo el campo, bloqueo (404) recarga al
	// estado no disponible.
	const toggleResponse = async (type: string) => {
		if (!post || !(await requireSession())) return;
		const payload = buildResponsePayload(type, post.categoria, undefined, isCategoryVerb);
		if ('error' in payload) {
			toast.show('error', payload.error);
			return;
		}
		if (!isCategoryVerb(post.categoria, type)) {
			toast.show('error', `«${type}» no vale para esta posta`);
			return;
		}
		try {
			if (myResponses.includes(type)) {
				await adhesionesApi.sacar(post.id, type);
				myResponses = myResponses.filter((x) => x !== type);
				counts = { ...counts, [type]: Math.max(0, (counts[type] ?? 0) - 1) };
			} else {
				await adhesionesApi.adherir(post.id, type);
				myResponses = [...myResponses, type];
				counts = { ...counts, [type]: (counts[type] ?? 0) + 1 };
			}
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
		const extras = verbsOf(post.categoria).slice(2);
		if (extras.length > 0) void toggleResponse(extras[0]);
		else void goto(`/postas/${post.id}`);
	}

	// Propósito: guardar idempotente con sesión.
	const savePost = async () => {
		if (!post || !(await requireSession())) return;
		try {
			if (post.guardada) await postsApi.desguardar(post.id);
			else await postsApi.guardar(post.id);
			post.guardada = !post.guardada;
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
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	}

	// Propósito: borrar con confirmación modal y vuelta al feed (solo autor).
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
			await goto('/feed');
		} catch (e) {
			deleting = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	}

	// Propósito: silenciar al autor desde el detalle (no autores); sin sesión va a /login.
	const muteAuthor = async () => {
		if (!post || !(await requireSession())) return;
		try {
			await worldApi.silenciarA(post.author_username);
			toast.show('success', `Silenciaste a @${post.author_username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		}
	}

	// Propósito: abrir el menú nativo (celular); si no existe, abre la ventana UI-38.
	const shareNative = async () => {
		if (!post) return;
		const url = urlDeCompartir(post.id);
		if (typeof navigator.share === 'function') {
			try {
				await navigator.share({ title: post.titulo, url });
			} catch {
				// El usuario cerró el menú: no es un error, no se avisa nada.
			}
			return;
		}
		hojaCompartir = true;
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

	// Propósito: monta el minimapa de 320×200 centrado en la posta (solo con coords).
	const mountMap = async () => {
		await tick();
		const p = detail.getData();
		if (!p || p.lat === null || p.lng === null || !mapEl) return;
		const L = await cargarLeaflet();
		const m = L.map(mapEl, { center: [p.lat, p.lng], zoom: 15, scrollWheelZoom: false });
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			maxZoom: 19,
			attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
		}).addTo(m);
		L.marker([p.lat, p.lng], { icon: iconoMarcador(L, 'idle') }).addTo(m);
		map = m;
	}
</script>

<svelte:head
	><title>{post ? `${post.titulo} — Posta` : 'Esa post no existe — Posta'}</title></svelte:head
>

<Masthead {fecha} />

<main class="mx-auto max-w-7xl px-4 py-6">
	<EstadoVista
		cargando={detail.getLoading()}
		error={detailError && detailError.status !== 404 ? (detailError.message ?? ERRORES.carga) : null}
		vacio={!post}
		titleVacio="Este papelito ya no está clavado"
		textVacio="Capaz se borró, venció o el enlace está mal."
		etiquetaActionVacio="Volver al feed"
		onactionVacio={() => goto('/feed')}
		onreintentar={() => detail.reload()}
	>
	{#if post}
		<!-- AI / AD -->
		<div class="flex flex-wrap items-center justify-between gap-2">
			<nav class="flex min-h-[44px] flex-wrap items-center gap-2 text-body" aria-label="Migas de pan">
				<Button variant="ghost" size="sm" onclick={() => history.back()}><Icon name="ArrowLeft" /> Volver</Button>
				{#each migas as miga, i}
					{#if i < migas.length - 1}
						<a class="text-ink-600 hover:text-ink-900" href="/feed">{miga}</a>
						<Icon name="ChevronRight" clase="text-ink-400" />
					{:else}
						<span class="font-semibold text-ink-900" aria-current="page">{miga}</span>
					{/if}
				{/each}
			</nav>
			<div class="flex items-center gap-2" aria-label="Acciones de la posta">
				<Button variant="secondary" size="sm" onclick={() => void savePost()}>
					{#if post.guardada}<Icon name="Bookmark" />{/if}
					{post.guardada ? 'Guardada' : 'Guardar'}
				</Button>
				<Button variant="secondary" size="sm" onclick={() => void shareNative()}>Compartir</Button>
				<div class="relative">
					<Button
						variant="ghost"
						size="sm"
						aria-label="Más acciones"
						aria-expanded={menuMas}
						onclick={() => (menuMas = !menuMas)}
					>
						<Icon name="Ellipsis" />
					</Button>
					{#if menuMas}
						<ul
							class="absolute right-0 z-menu mt-1 w-44 border border-ink-200 bg-paper py-1 shadow-lg"
							role="menu"
						>
							{#if isMine}
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; void goto(`/postas/${post.id}/editar`); }}>Editar</button></li>
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body text-danger hover:bg-paper-raised" onclick={() => { menuMas = false; void deletePost(); }}>Borrar</button></li>
							{/if}
							{#if !isMine}
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; void muteAuthor(); }}>Silenciar</button></li>
							{/if}
							<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; reportRef?.abrir(); }}>Reportar</button></li>
						</ul>
					{/if}
				</div>
			</div>
		</div>

		<!-- Barra pegajosa de celular: verbos + Guardar + Compartir -->
		<div
			class="sticky top-0 z-mapa-overlay mt-3 flex items-center gap-2 overflow-x-auto border-y border-ink-200 bg-paper py-2 lg:hidden"
			aria-label="Acciones rápidas"
		>
			{#each verbsOf(post.categoria).slice(0, 2) as v}
				<button
					type="button"
					class="min-h-[44px] shrink-0 border px-3 py-1 text-body {myResponses.includes(v) ? 'border-brand bg-brand-soft font-semibold' : 'border-ink-200'}"
					aria-pressed={myResponses.includes(v)}
					onclick={() => void toggleResponse(v)}
				>
					{etiquetaVerbo(v)}{counts[v] ? ` · ${counts[v]}` : ''}
				</button>
			{/each}
			<button type="button" class="min-h-[44px] shrink-0 border border-ink-200 px-3 py-1 text-body" onclick={() => void savePost()}>
				{post.guardada ? 'Guardada' : 'Guardar'} {#if post.guardada}<Icon name="Bookmark" />{/if}
			</button>
			<button type="button" class="min-h-[44px] shrink-0 border border-ink-200 px-3 py-1 text-body" onclick={() => void shareNative()}>
				Compartir
			</button>
		</div>

		<!-- CI / CC / CD -->
		<div class="mt-4 grid gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,520px)_minmax(0,320px)] lg:justify-center lg:items-start">
			<article class="mx-auto w-full max-w-[560px]" aria-label="Papelito completo">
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
					onReport={() => reportRef?.abrir()}
					onEdit={() => void goto(`/postas/${post.id}/editar`)}
					onDelete={() => void deletePost()}
					onAuthor={() => void goto(`/user/${post.author_username}`)}
				/>
				{#if post.foto}
					<button
						type="button"
						class="mt-2 block w-full"
						aria-label="Ampliar foto de la posta"
						onclick={(e) => openViewer(e.currentTarget)}
					>
						<img src={post.foto} alt="Foto de {post.titulo}" class="aspect-[4/3] w-full object-cover" loading="lazy" />
					</button>
				{/if}
				<h1 class="sr-only">{post.titulo}</h1>
				{#if isMine && !post.resolved}
					<button
						type="button"
						class="mt-2 inline-flex min-h-[44px] items-center px-3 text-body font-semibold text-ink-700"
						onclick={() => void resolvePost()}
						aria-label={`${verboResolver(post.categoria)} la posta «${post.titulo}»`}
					>
						{verboResolver(post.categoria)}
					</button>
				{/if}
				<PostDetails items={post.items ?? []} />
			</article>

			<div class="mx-auto flex w-full max-w-[520px] flex-col" aria-label="Conversación y compartir">
				<PostChat post={post} onchange={() => detail.reload()} />
				<section aria-label="Compartir esta posta" class="mt-3 flex flex-wrap gap-2">
					<Button variant="secondary" size="sm" onclick={() => (hojaCompartir = true)}>Copiar enlace</Button>
					<Button variant="secondary" size="sm" onclick={() => void shareNative()}>Compartir</Button>
				</section>
			</div>

			<aside class="mx-auto flex w-full max-w-[320px] flex-col gap-4" aria-label="Datos de la posta">
				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Autor">
					<h2 class="font-display text-base font-semibold text-ink-900">Autor</h2>
					<div class="mt-2 flex items-center gap-3">
						<span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ink-200 text-xl font-semibold text-ink-700" aria-hidden="true">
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
							<Button variant="secondary" size="sm" onclick={() => void goto(`/login?redirect=${encodeURIComponent(`/postas/${post.id}`)}`)}>
								Mensaje
							</Button>
						</div>
					{/if}
				</section>

				{#if post.lat !== null && post.lng !== null}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Ubicación de la posta">
						<h2 class="font-display text-base font-semibold text-ink-900">Ubicación</h2>
						<div bind:this={mapEl} class="mt-2 h-[200px] w-full border border-ink-200" role="img" aria-label="Minimapa de la ubicación"></div>
						<a
							class="mt-2 inline-flex min-h-[44px] items-center gap-1 text-body text-brand hover:underline"
							href="/mapa?caja={encodeURIComponent(post.author_username)}"
						>
							<Icon name="MapPin" />
							<span>Ver en la ciudad</span>
						</a>
					</section>
				{/if}

				{#if meetup}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
						<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
						<p class="mt-1 text-body text-ink-700">{meetup}</p>
					</section>
				{/if}

				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Adhesiones">
					<h2 class="font-display text-base font-semibold text-ink-900">Adhesiones</h2>
					<ul class="mt-2 flex flex-col gap-1">
						{#each responseRows(post.categoria, counts, verbsOf) as f}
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
					{#if responseRows(post.categoria, counts, verbsOf).every((f) => f.count === 0)}
						<p class="text-body text-ink-600">Todavía sin adhesiones.</p>
					{/if}
				</section>

				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
					<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
					<p class="mt-1 text-body text-ink-700">
						Publicada {formatoFechaSeguro(post.created_at)}{typeof post.vistas === 'number' ? ` · ${post.vistas} vistas` : ''}{post.expires_at ? ` · Vence ${formatoFechaSeguro(post.expires_at)}` : ''}
					</p>
					{#if post.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">Resuelta</p>{/if}
				</section>
			</aside>
		</div>

		<!-- BI / BC / BD -->
		<div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,520px)_minmax(0,320px)] lg:justify-center">
			<div class="hidden lg:block" aria-hidden="true"></div>
			<section aria-label="Más de @{post.author_username}">
				<h2 class="font-display text-lg font-semibold text-ink-900">Más de @{post.author_username}</h2>
				{#if masAutor.length === 0}
					<p class="mt-2 text-body text-ink-600">Por ahora no hay más papelitos de este autor.</p>
				{:else}
					<ul class="mt-2 flex flex-col gap-2">
						{#each masAutor as r}
							<li><a class="block" href="/postas/{r.id}" aria-label="Ver {r.titulo}"><PostNote post={r} size="mini" /></a></li>
						{/each}
					</ul>
				{/if}
			</section>
			<section aria-label="Parecidas">
				<h2 class="font-display text-lg font-semibold text-ink-900">Parecidas</h2>
				{#if similares.length === 0}
					<p class="mt-2 text-body text-ink-600">No hay parecidas en esta categoría por ahora.</p>
				{:else}
					<ul class="mt-2 flex flex-col gap-2">
						{#each similares as r}
							<li><a class="block" href="/postas/{r.id}" aria-label="Ver {r.titulo}"><PostNote post={r} size="mini" /></a></li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>

		<ReportarModal
			bind:this={reportRef}
			bind:open={reportModal}
			objectType="posta"
			objectId={post.id}
			titulo="Reportar post"
		/>

		{#if viewerPhoto && post.foto}
			<div
				id="visor-foto"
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

		{#if post}
			<CompartirModal
				bind:open={hojaCompartir}
				titulo={post.titulo}
				cuerpo={post.cuerpo}
				enlace={urlDeCompartir(post.id)}
			/>
		{/if}
	{/if}
	</EstadoVista>
</main>
