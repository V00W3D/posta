<!--
TYPE: Functional
ROLE: Sección Charla del detalle de la posta
RESPONSIBILITY: Feed cronológico de mensajes con envío y polling simple
MAIN OPERATION: Lista, envía y refresca mensajes; delega encuentro y burbuja
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component PostChat
	 * @description Sección "Charla" del detalle: feed cronológico de mensajes
	 *              de lectura pública (sin sesión se ve, solo interactuar pide
	 *              entrar) con polling simple cada 10 s (solo pestaña visible, sin
	 *              realtime), aviso de monitoreo IA, envío con pending y error
	 *              inline, y panel de detecciones con acciones propuestas.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { messageApi } from '$lib/features/posts/api';
	import { loginRedirect } from '$lib/features/posts/detail';
	import { subirMedio } from '$lib/features/media';
	import { session } from '$lib/stores.svelte';
	import { askConfirm } from '$lib/design-system/primitives/confirm.svelte';
	import { MESSAGE_LIMITS, type Detection, type Post, type PostMessage } from '$lib/domain/post';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import PostChatMeetup from '$lib/features/posts/PostChatMeetup.svelte';
	import PostChatMessage from '$lib/features/posts/PostChatMessage.svelte';
	import {buildThread, type ThreadNode} from '$lib/features/posts/thread';

	type Props = {
		post: Post;
		hideTitle?: boolean;
		colapsable?: boolean;
		formArriba?: boolean;
		onchange?: () => void;
	};

	let { post, hideTitle = false, colapsable = false, formArriba = false, onchange }: Props = $props();

	let messages = $state<PostMessage[]>([]);
	// Propósito: hilos largos arrancan recortados en el feed; Ver más los despliega.
	let threadOpen = $state(false);
	let loading = $state(true);
	let errorCarga = $state('');
	let total = $state(0);
	let hayMas = $state(false);
	const PAGE = 50;
	let texto = $state('');
	let enviando = $state(false);
	let errorEnvio = $state('');
	let zonaCharla = $state<HTMLElement | null>(null);
	let field = $state<HTMLTextAreaElement | null>(null);
	let detecciones = $state<Detection[]>([]);
	let cancelConstancia = $state(false);
	let encuentroAbierto = $state(false);
	let timer: ReturnType<typeof setInterval> | null = null;
	let editingId = $state<string | null>(null);
	let replyTo = $state<PostMessage | null>(null);
	let adjuntos = $state<{ url: string; nombre: string }[]>([]);
	let fileInput: HTMLInputElement | null = $state(null);
	let subiendo = $state(false);
	let collapsedIds = $state<string[]>([]);
	// Propósito: POST-14 hilos — árbol padre→hijos con profundidad por mensaje.
	const thread = $derived(buildThread(messages));
	const byId = $derived(new Map(messages.map((m) => [m.id, m])));
	/** Etiqueta del destinatario de la respuesta ("Vos" o "@usuario"). */
	const labelOf = (m: PostMessage): string =>
		m.author_id && m.author_id === session.getUserId() ? 'Vos' : `@${m.author_username || '¿?'}`;
	// Propósito: POST-18 comentarios bajo demanda — colapsado por defecto;
	// el botón "Comentarios · N" expande la lista y la caja de envío.
	// Si falla, queda colapsado sin romper el detalle.
	let abierto = $state(false);
	let editText = $state('');
	let reportedMessage = $state('');
	let reportModal = $state(false);
	let reportRef = $state<{ abrir: () => void } | null>(null);

	/** Total a mostrar: el del servidor si vino, si no el de la página. */
	const mostrarTotal = $derived(Math.max(post.n_mensajes ?? 0, total));

	/** Mensaje nuevo desde el encuentro/precio: se suma y se actualizan detecciones. */
	const alRecibirMensaje = (m: PostMessage, d: Detection[]) => {
		messages = [...messages, m];
		detecciones = d;
	}

	// Propósito: refresca el feed sin pisar el input; decide si hubo error de carga.
	const refrescar = async () => {
		try {
			messages = await messageApi.list(post.id, PAGE, 0);
			hayMas = messages.length >= PAGE;
			total = messages.length;
			errorCarga = '';
		} catch (e) {
			errorCarga = e instanceof Error ? e.message : caida('cargar la charla');
		} finally {
			loading = false;
		}
	}

	// Propósito: carga los anteriores (hacia atrás) anteponiéndolos al feed.
	const cargarAnteriores = async () => {
		try {
			const prev = await messageApi.list(post.id, PAGE, messages.length);
			if (prev.length === 0) {
				hayMas = false;
				return;
			}
			messages = [...prev, ...messages];
			hayMas = prev.length >= PAGE;
		} catch (e) {
			errorCarga = e instanceof Error ? e.message : caida('cargar la charla');
		}
	}

	// Propósito: edita el propio mensaje en ventana; si falla, error inline.
	const saveEdit = async (m: PostMessage, body: string) => {
		const c = body.trim();
		if (!c) return;
		try {
			const upd = await messageApi.editar(post.id, m.id, c);
			messages = messages.map((x) => (x.id === m.id ? upd : x));
			editingId = null;
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : caida('editar');
		}
	}

	// Propósito: borra el propio mensaje con confirmación (ajeno → 403 del backend).
	const borrar = async (m: PostMessage) => {
		let ok = false;
		try {
			ok = await askConfirm({
				title: 'Borrar mensaje',
				message: '¿Borrar tu mensaje de la charla?',
				okLabel: 'Borrar',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		try {
			await messageApi.borrar(post.id, m.id);
			messages = messages.filter((x) => x.id !== m.id);
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : caida('borrar');
		}
	}

	// Propósito: envío optimista — el mensaje aparece de inmediato y si falla
	// queda marcado "enviando" con reintento, sin perder lo escrito.
	const enviar = async () => {
		const extra = adjuntos.map((x) => x.url).join('\n');
		const body = (texto.trim() + (extra ? '\n' + extra : '')).trim();
		if (!body || enviando || post.resolved) return;
		enviando = true;
		errorEnvio = '';
		const optimista: PostMessage = {
			id: `tmp-${Date.now()}`,
			posta_id: post.id,
			author_id: session.isAuthenticated() ? (session.getUserId() ?? 'yo') : 'yo',
			cuerpo: body,
			parent_id: replyTo?.id ?? null,
			created_at: new Date().toISOString(),
			editado: false,
			pendiente: true
		} as PostMessage;
		const parent = replyTo?.id ?? null;
		messages = [...messages, optimista];
		texto = '';
		adjuntos = [];
		replyTo = null;
		adjustField();
		try {
			const out = await messageApi.crear(post.id, body, parent);
			messages = messages.map((m) => (m.id === optimista.id ? out.mensaje : m));
			detecciones = out.detecciones ?? [];
			cancelConstancia = (out.detecciones ?? []).some((d) => d.accion === 'registrar_cancelacion');
			for (const d of detecciones) {
				if (d.accion === 'fijar_encuentro') encuentroAbierto = true;
			}
			texto = '';
		} catch (e) {
			messages = messages.map((m) =>
				m.id === optimista.id ? { ...m, pendiente: false, fallo: true } : m
			);
			texto = body;
			if (parent) replyTo = byId.get(parent) ?? null;
			errorEnvio = e instanceof Error ? e.message : caida('enviar');
		} finally {
			enviando = false;
		}
	}

	// Propósito: reintenta un mensaje que quedó en "fallo" sin duplicar el feed.
	const reintentar = async (id: string) => {
		const m = messages.find((x) => x.id === id);
		if (!m || enviando) return;
		messages = messages.filter((x) => x.id !== id);
		texto = m.cuerpo;
		await enviar();
	}

	// Propósito: sube foto/video/archivo y lo deja listo para enviar con el texto.
	const adjuntar = async (files: FileList | null): Promise<void> => {
		if (!files || files.length === 0 || subiendo) return;
		subiendo = true;
		errorEnvio = '';
		try {
			for (const f of Array.from(files)) {
				const out = await subirMedio(f);
				adjuntos = [...adjuntos, { url: out.url ?? out.id ?? '', nombre: f.name }];
			}
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : caida('enviar');
		} finally {
			subiendo = false;
			if (fileInput) fileInput.value = '';
		}
	};

	// Propósito: el campo crece con el texto (máx. 5 renglones) y avisa el resto.
	const adjustField = () => {
		if (!field) return;
		field.style.height = 'auto';
		const max = 5 * 24;
		field.style.height = `${Math.min(field.scrollHeight, max)}px`;
	}


	// Propósito: colapsa o expande una rama del hilo (solo visual, el hilo sigue).
	const toggleBranch = (id: string) => {
		collapsedIds = collapsedIds.includes(id)
			? collapsedIds.filter((x) => x !== id)
			: [...collapsedIds, id];
	}

	// La charla vive en cada tarjeta del feed: cargar las 40 al montar es
	// una tormenta de pedidos. Se carga al entrar al viewport y el polling
	// solo corre visible (pestaña + tarjeta). En detalle siempre se ve.
	let chatVisible = $state(false);
	let chatLoaded = $state(false);
	let chatObserver: IntersectionObserver | null = null;
	onMount(() => {
		if (zonaCharla && typeof IntersectionObserver !== 'undefined') {
			chatObserver = new IntersectionObserver(
				(entries) => {
					const seen = entries.some((e) => e.isIntersecting);
					chatVisible = seen;
					if (seen && !chatLoaded) {
						chatLoaded = true;
						void refrescar();
					}
				},
				{ rootMargin: '200px' }
			);
			chatObserver.observe(zonaCharla);
		} else {
			chatVisible = true;
			chatLoaded = true;
			void refrescar();
		}
		// Polling simple cada 10 s, solo con pestaña visible (no hay realtime).
		timer = setInterval(() => {
			if (document.visibilityState === 'visible' && chatVisible) void refrescar();
		}, 10_000);
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
		chatObserver?.disconnect();
		chatObserver = null;
	});
</script>

<section
	aria-label="Conversación de la publicación"
	bind:this={zonaCharla}
	class="flex min-h-0 flex-col"
>
	{#if colapsable && !abierto}
		<button
			type="button"
			class="flex min-h-[44px] w-full items-center justify-between px-1 text-left"
			aria-expanded="false"
			aria-label="Abrir comentarios"
			onclick={() => (abierto = true)}
		>
			<span class="font-display text-base font-semibold text-ink-900">Comentarios{mostrarTotal ? ` · ${mostrarTotal}` : ''}</span>
			<span class="text-body text-ink-600" aria-hidden="true"><Icon name="ChevronDown" /></span>
		</button>
	{:else}
	{#if colapsable}
		<button
			type="button"
			class="flex min-h-[44px] w-full items-center justify-between px-1 text-left"
			aria-expanded="true"
			aria-label="Cerrar comentarios"
			onclick={() => (abierto = false)}
		>
			<span class="font-display text-base font-semibold text-ink-900">Comentarios{mostrarTotal ? ` · ${mostrarTotal}` : ''}</span>
			<span class="text-body text-ink-600" aria-hidden="true"><Icon name="ChevronUp" /></span>
		</button>
	{/if}
	{#if !hideTitle}
		<h2 class="font-display text-lg font-semibold text-ink-900">
			Conversación · {mostrarTotal}
		</h2>
		<p class="mt-0.5 text-caption text-ink-600">Conversación con lector — propone, no decide</p>
	{/if}

	<PostChatMeetup
		{post}
		bind:detecciones
		bind:encuentroAbierto
		onmensaje={alRecibirMensaje}
		{onchange}
	/>
	{#if cancelConstancia}
		<p class="mt-3 border border-caution px-3 py-2 text-body text-ink-900">
			Quedó constancia de la cancelación en la charla. Si sos el autor, podés resolver o borrar
			la posta desde el feed.
		</p>
	{/if}

	{#snippet formulario()}
		<form
			class="mt-3 pt-2 {formArriba ? '' : 'border-t border-ink-200 bg-paper-raised sticky bottom-0'}"
			onsubmit={(e) => {
				e.preventDefault();
				void enviar();
			}}
		>
			{#if replyTo}
				<p class="mb-1 flex min-h-[44px] items-center justify-between gap-2 text-caption text-ink-700">
					<span>Respondiendo a {labelOf(replyTo)}</span>
					<button
						type="button"
						class="font-semibold underline"
						aria-label="Cancelar respuesta"
						onclick={() => (replyTo = null)}
					>
						Cancelar
					</button>
				</p>
			{/if}
			<label class="sr-only" for="chat-field-{post.id}">Escribir algo</label>
			<div class="flex items-start gap-2">
				<div class="flex w-10 shrink-0 flex-col items-center gap-0.5 pt-1">
					<Avatar username={session.getUsername() || '?'} tamano={32} />
					<span class="max-w-10 truncate text-caption text-ink-600">{session.getUsername() || ''}</span>
				</div>
				<div class="relative min-w-0 flex-1">
				<textarea
					id="chat-field-{post.id}"
					bind:this={field}
					enterkeyhint="send"
					class="round-md max-h-[120px] min-h-[64px] w-full resize-none border border-ink-200 bg-paper px-3 py-2 pr-8 text-body text-ink-900"
					bind:value={texto}
					oninput={() => adjustField()}
					rows="2"
					maxlength={MESSAGE_LIMITS.cuerpo.max}
					placeholder="Escribir algo..."
					aria-label="Escribir algo"
					aria-describedby="contador-charla-{post.id}"
				></textarea>
				<button
					type="button"
					class="absolute right-2 bottom-2 inline-flex min-h-[32px] min-w-[32px] items-center justify-center text-ink-600 hover:text-ink-900"
					aria-label="Adjuntar foto, video o archivo"
					disabled={subiendo}
					onclick={() => fileInput?.click()}
				>
					<Icon name="Paperclip" decorativo />
				</button>
				</div>
			</div>
			{#if adjuntos.length > 0}
				<ul class="mt-1 flex flex-wrap gap-1" aria-label="Archivos adjuntos">
					{#each adjuntos as adj, i}
						<li class="round-md inline-flex items-center gap-1 border border-ink-200 bg-paper px-2 py-1 text-caption text-ink-700">
							<span class="max-w-40 truncate">{adj.nombre}</span>
							<button type="button" class="font-semibold" aria-label="Quitar {adj.nombre}" onclick={() => (adjuntos = adjuntos.filter((_, j) => j !== i))}>×</button>
						</li>
					{/each}
				</ul>
			{/if}
			<div class="mt-0.5 flex items-center justify-between gap-2">
				{#if texto.length > 0}
					<span id="contador-charla-{post.id}" class="text-caption text-ink-600" aria-live="polite">
						{texto.length}/{MESSAGE_LIMITS.cuerpo.max}
					</span>
				{:else}
					<span class="text-caption text-ink-600" aria-hidden="true"></span>
				{/if}
				<input
					type="file"
					class="sr-only"
					bind:this={fileInput}
					accept="image/*,video/*,.pdf,.doc,.docx,.txt"
					multiple
					tabindex={-1}
					aria-hidden="true"
					onchange={(e) => void adjuntar((e.currentTarget as HTMLInputElement).files)}
				/>
				<button
					type="button"
					class="round-md inline-flex min-h-[44px] min-w-[44px] items-center gap-1 bg-brand px-2 text-button-sm text-on-brand disabled:opacity-60"
					disabled={enviando || subiendo}
					onclick={() => void enviar()}
				>
					<Icon name="Send" decorativo />
					{enviando || subiendo ? 'Enviando…' : 'Enviar'}
				</button>
			</div>
		</form>
	{/snippet}
	{#if formArriba && session.isAuthenticated()}
		{@render formulario()}
	{/if}
	{#if loading}
		<p class="mt-3 text-body text-ink-600">Cargando charla…</p>
	{:else}
		{#if errorCarga}<div class="mt-3"><ErrorBanner message={errorCarga} /></div>{/if}
		{#if hayMas}
			<Button variant="ghost" size="sm" onclick={() => void cargarAnteriores()}>
				Cargar anteriores
			</Button>
		{/if}
		{#if messages.length > 8}
			<div class="mt-3 flex justify-start">
				<Button variant="ghost" size="sm" aria-expanded={threadOpen} onclick={() => (threadOpen = !threadOpen)}>
					{threadOpen ? 'Ver menos' : `Ver más (${messages.length})`}
				</Button>
			</div>
		{/if}
		<ol
			class="mt-3 flex min-h-0 flex-col gap-2 overflow-y-auto {messages.length > 8 && !threadOpen ? 'max-h-[22rem]' : ''}"
			aria-live="polite"
			aria-label="Mensajes de la conversación"
			data-thread-root
		>
			{#snippet rama(nodos: ThreadNode[])}
				{#each nodos as n (n.message.id)}
					{@const collapsed = collapsedIds.includes(n.message.id)}
					<PostChatMessage
						m={n.message}
						depth={n.depth}
						replyTo={n.message.parent_id ? labelOf(byId.get(n.message.parent_id) ?? n.message) : null}
						collapsed={collapsed}
						conHijas={n.children.length > 0 && !collapsed}
						childCount={n.children.length}
						editando={editingId === n.message.id}
						{editText}
						onempezarEdicion={() => {
							editingId = n.message.id;
							editText = n.message.cuerpo;
						}}
						onedicionTexto={(v) => (editText = v)}
						onguardarEdicion={() => void saveEdit(n.message, editText)}
						onborrar={() => void borrar(n.message)}
						onreintentar={() => void reintentar(n.message.id)}
						onresponder={() => {
							if (!session.isAuthenticated()) {
								errorEnvio = 'Tenés que entrar para responder';
								return;
							}
							replyTo = n.message;
							field?.focus();
						}}
						ontoggle={() => toggleBranch(n.message.id)}
						onreportar={() => {
							reportedMessage = n.message.id;
							reportRef?.abrir();
						}}
										>
						{#if n.children.length > 0 && !collapsed}
							<ol class="hilo" aria-label="Respuestas">
								{@render rama(n.children)}
							</ol>
						{/if}
					</PostChatMessage>

				{:else}
					<li class="text-body text-ink-600">Todavía no hay mensajes. Rompé el hielo.</li>
				{/each}
			{/snippet}
			{@render rama(thread)}
		</ol>

		{#if post.resolved}
			<p class="mt-3 border border-ink-200 bg-paper px-3 py-2 text-body text-ink-600" role="status">
				Esta publicación ya está resuelta
			</p>
		{:else if !session.isAuthenticated()}
			<p class="mt-3 text-body text-ink-700">
				Tenés que <a href={loginRedirect(post.id)} class="text-brand hover:underline">entrar</a> para participar en la charla.
			</p>
		{/if}
		{#if !formArriba && session.isAuthenticated()}
			{@render formulario()}
		{/if}
		{#if errorEnvio}<div class="mt-2"><ErrorBanner message={errorEnvio} /></div>{/if}
	{/if}
	<ReportarModal
		bind:this={reportRef}
		bind:open={reportModal}
		objectType="mensaje"
		objectId={reportedMessage}
		titulo="Reportar mensaje"
	 />
	{/if}
</section>

<style>
	.hilo {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.hilo > :global(li) {
		position: relative;
	}
	/* Codo: del eje del avatar padre (13) al avatar (22px, curva 8px) */
	.hilo > :global(li)::before {
		content: '';
		position: absolute;
		left: -23px;
		top: -1px;
		width: 24px;
		height: 15px;
		border-left: 2px solid var(--color-ink-200);
		border-bottom: 2px solid var(--color-ink-200);
		border-bottom-left-radius: 8px;
	}
	/* Recto para las no-últimas: la espina las cruza sin curva, solo la última lleva codo */
	.hilo > :global(li:not(:last-child))::before {
		top: 13px;
		height: 0;
		border-left: none;
		border-bottom-left-radius: 0;
	}
	/* Tramo: de punta a punta hasta la próxima (pisa el codo, mismo color: invisible); la última no dibuja */
	.hilo > :global(li:not(:last-child))::after {
		content: '';
		position: absolute;
		left: -23px;
		top: 0;
		bottom: -0.5rem;
		border-left: 2px solid var(--color-ink-200);
	}
</style>
