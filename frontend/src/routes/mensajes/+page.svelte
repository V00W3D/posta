<script lang="ts">
	import {
	caida,
	ERROR_DM_BLOCKED,
	ERROR_DM_NO_ACCOUNT
} from '$lib/voz/messages';
	/**
	 * @component MensajesPage
	 * @description Bandeja + hilo de directos (UI-13/SOC-05): buscador,
	 * Chats·Solicitudes, burbujas por día con Visto, compositor
	 * con contador y SSE en vivo sin mover el scroll.
	 * Ajeno da 404; 403 no dice por qué (backend).
	 */
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { esApiError, BASE_URL } from '$lib/core/http';
	import { mensajesApi, type Conversacion, type LayaSignals, type MensajeDirecto } from '$lib/features/messages/api';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import {
		groupByDay,
		debeBajarAlRecibir,
		labelDia,
		labelMessage,
		filtrarBandeja,
		shortTime,
		MENSAJE_AVISO,
		MENSAJE_MAX,
		vistoUltimoPropio
	} from '$lib/features/messages/chat';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Botonera from '$lib/design-system/primitives/Botonera.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import BloquearModal from '$lib/features/ventanas/BloquearModal.svelte';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';

	let conversations = $state<Conversacion[]>([]);
	let loading = $state(true);
	let falloCarga = $state(false);
	let activa = $state<string | null>(null);
	let messages = $state<MensajeDirecto[]>([]);
	let loadingThread = $state(false);
	let falloHilo = $state(false);
	let hiloAjeno = $state(false);
	let body = $state('');
	let enviando = $state(false);
	let noAcepta = $state(false);
	let solicitud = $state(false);
	let requestedByMe = $state(false);
	let textoBusqueda = $state('');
	let tab = $state<'chats' | 'solicitudes'>('chats');
	let menuAbierto = $state(false);
	let nuevoAbierto = $state(false);
	let nuevoPara = $state('');
	let nuevoTexto = $state('');
	let escribiendo = $state(false);
	let sinConexion = $state(false);
	let fallidos = $state<{ body: string }[]>([]);
	let mobileInChat = $state(false);
	let hiloEl = $state<HTMLElement | null>(null);
	let escribiendoTimer: ReturnType<typeof setTimeout> | null = null;
	let editingId = $state<string | null>(null);
	let editingText = $state('');
	let layaOn = $state(true);
	let signals = $state<LayaSignals>({ alert: null, deals: [], total: 0, since: null });
	let showDigest = $state(false);

	let activaConv = $derived(conversations.find((c) => c.conversacion_id === activa) ?? null);
	let otro = $derived(activaConv?.con?.username ?? page.url.searchParams.get('para') ?? '');
	let visibles = $derived(filtrarBandeja(conversations, textoBusqueda, tab));
	let nSolicitudes = $derived(conversations.filter((c) => c.solicitud && !c.solicitada_por_mi).length);
	let groups = $derived(groupByDay(messages));
	let visto = $derived(vistoUltimoPropio(messages, session.getUserId() ?? ''));
	let ultimoPropioId = $derived([...messages].reverse().find((m) => m.author_id === session.getUserId())?.id);
	let aceptada = $derived(!solicitud || requestedByMe);
	let para = $derived(page.url.searchParams.get('para') ?? '');

	// Propósito: decide si el hilo baja solo; si el usuario lee viejos, el scroll queda quieto.
	const cercaDelFondo = (): boolean => {
		if (!hiloEl) return true;
		return hiloEl.scrollHeight - hiloEl.scrollTop - hiloEl.clientHeight < 120;
	}

	const bajar = async () => {
		await tick();
		hiloEl?.scrollTo({ top: hiloEl.scrollHeight });
	}

	const loadInbox = async () => {
		falloCarga = false;
		try {
			const r = await mensajesApi.bandeja(50);
			conversations = r.conversaciones;
			if (nSolicitudes > 0 && tab === 'solicitudes') return;
		} catch {
			if (!conversations.length) falloCarga = true;
		} finally {
			loading = false;
		}
	}

	// Propósito: abre un chat y marca leído; ajeno (404) se muestra, no se adivina.
	const abrir = async (id: string) => {
		activa = id;
		falloHilo = false;
		hiloAjeno = false;
		noAcepta = false;
		loadingThread = true;
		messages = [];
		mobileInChat = true;
		try {
			const r = await mensajesApi.chat(id, 50);
			messages = r.mensajes;
			layaOn = r.laya_on ?? true;
			signals = r.laya ?? { alert: null, deals: [], total: 0, since: null };
			showDigest = false;
			solicitud = r.solicitud;
			requestedByMe = r.solicitada_por_mi;
			void mensajesApi.marcarLeido(id).catch(() => {});
			void loadInbox();
			void bajar();
		} catch (e) {
			if (esApiError(e) && e.status === 404) hiloAjeno = true;
			else falloHilo = true;
		} finally {
			loadingThread = false;
		}
	}

	// Propósito: envía al chat activo o inicia uno desde ?para=/Nuevo; el texto se conserva si falla.
	const send = async () => {
		const texto = body.trim();
		if (!texto || enviando) return;
		if (!otro) return;
		enviando = true;
		noAcepta = false;
		const bajarSi = cercaDelFondo();
		try {
			const r = await mensajesApi.enviar(otro, texto);
			body = '';
			if (!activa) {
				await loadInbox();
				await abrir(r.conversacion_id);
			} else {
				await abrir(activa);
			}
			if (!bajarSi) void bajar();
		} catch (e) {
			if (esApiError(e) && e.status === 403) noAcepta = true;
			else {
				fallidos = [...fallidos, { body: texto }];
				toast.show('error', caida('enviar. Reintentá.'));
			}
		} finally {
			enviando = false;
		}
	}

	const reintentarFallido = (i: number) => {
		const f = fallidos[i];
		if (!f) return;
		fallidos = fallidos.filter((_, j) => j !== i);
		body = f.body;
		void send();
	}

	// Propósito: editar/borrar mensajes propios del hilo (SOC-11); ajeno da 404 idéntico.
	const startEditing = (m: MensajeDirecto) => {
		editingId = m.id;
		editingText = m.cuerpo;
	}

	const saveEdit = async () => {
		if (!editingId || !editingText.trim()) return;
		try {
			await mensajesApi.editar(editingId, editingText.trim());
			editingId = null;
			editingText = '';
			if (activa) await abrir(activa);
		} catch {
			toast.show('error', caida('editar el mensaje.'));
		}
	}

	// Propósito: borrar mensaje propio con confirmación (sin Deshacer,
	// igual que borrar post: destructivo pide modal).
	const deleteMessage = async (id: string) => {
		const ok = await confirmDialog
			.request({
				title: 'Borrar mensaje',
				message: '¿Borrar este mensaje? Esta acción no se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		try {
			await mensajesApi.borrar(id);
			if (activa) await abrir(activa);
		} catch {
			toast.show('error', caida('borrar el mensaje.'));
		}
	}

	const accept = async () => {
		if (!activa) return;
		try {
			await mensajesApi.aceptarSolicitud(activa);
			solicitud = false;
			requestedByMe = true;
			await loadInbox();
			await tick();
			document.getElementById('compositor')?.focus();
		} catch {
			toast.show('error', caida('aceptar la solicitud.'));
		}
	}

	const reject = async () => {
		if (!activa) return;
		try {
			await mensajesApi.rechazarSolicitud(activa);
			toast.show('success', 'Solicitud rechazada');
			activa = null;
			mobileInChat = false;
			await loadInbox();
		} catch {
			toast.show('error', caida('rechazar'));
		}
	}

	// Propósito: bloquear pasa por BloquearModal (UI-20) igual que en el
	// perfil: decidir con información + alternativa de silenciar del menú.
	// El modal ya avisa el éxito; acá solo se limpia el hilo.
	let modalBloqueo = $state(false);
	const block = async () => {
		if (!otro) return;
		await mensajesApi.bloquear(otro);
		if (activa) await mensajesApi.estado(activa, { oculta: true }).catch(() => {});
		activa = null;
		mobileInChat = false;
		menuAbierto = false;
		await loadInbox();
	}

	const toggleLaya = async () => {
		if (!activa) return;
		try {
			await mensajesApi.estado(activa, { laya: !layaOn });
			layaOn = !layaOn;
			menuAbierto = false;
			toast.show('success', layaOn ? 'IA prendida en este chat' : 'IA apagada en este chat');
		} catch {
			toast.show('error', caida('cambiar la IA.'));
		}
	}

	const mute = async () => {
		if (!activa) return;
		try {
			await mensajesApi.estado(activa, { silenciada: !(activaConv?.silenciada ?? false) });
			menuAbierto = false;
			await loadInbox();
		} catch {
			toast.show('error', caida('silenciar'));
		}
	}

	const deleteConversation = async () => {
		if (!activa) return;
		try {
			await mensajesApi.estado(activa, { oculta: true });
			toast.show('success', 'Conversación borrada');
			activa = null;
			mobileInChat = false;
			menuAbierto = false;
			await loadInbox();
		} catch {
			toast.show('error', caida('borrar'));
		}
	}

	const createNew = async () => {
		const dest = nuevoPara.trim().replace(/^@/, '');
		const texto = nuevoTexto.trim();
		if (!dest || !texto) return;
		enviando = true;
		try {
			const r = await mensajesApi.enviar(dest, texto);
			nuevoAbierto = false;
			nuevoPara = '';
			nuevoTexto = '';
			await loadInbox();
			await abrir(r.conversacion_id);
		} catch (e) {
			if (esApiError(e) && e.status === 403) toast.show('error', ERROR_DM_BLOCKED);
			else if (esApiError(e) && e.status === 404) toast.show('error', ERROR_DM_NO_ACCOUNT);
			else toast.show('error', caida('enviar. Reintentá.'));
		} finally {
			enviando = false;
		}
	}

	const alTeclear = (e: KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			void send();
		}
	}

	const avisarEscribiendo = () => {
		if (escribiendoTimer) clearTimeout(escribiendoTimer);
		escribiendo = true;
		escribiendoTimer = setTimeout(() => (escribiendo = false), 4000);
	}

	// Propósito: esperar a session.refresh() del layout; el onMount sin
	// espera redirigía a /login incluso con sesión válida en recarga directa.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (!session.isAuthenticated()) {
				void goto('/login?redirect=/mensajes');
				return;
			}
			void loadInbox();
			const conversation = page.url.searchParams.get('conv');
			if (conversation) void abrir(conversation);
			else if (para) {
				nuevoPara = para;
				nuevoTexto = '';
			}
			openSource();
		}
	});

	// Propósito: el WS en vivo solo existe con sesión (antes se abría hasta
	// para el visitante y caía a 401 con cartel de reconexión espurio).
	let fuente: WebSocket | null = null;
	let socketAlive = true;
	let socketRetry: ReturnType<typeof setTimeout> | null = null;
	let socketDelayMs = 1000;
	const SOCKET_DELAY_MAX = 10000;
	const retrySocket = () => {
		if (socketRetry || !socketAlive) return;
		sinConexion = true;
		socketRetry = setTimeout(() => {
			socketRetry = null;
			socketDelayMs = Math.min(socketDelayMs * 2, SOCKET_DELAY_MAX);
			openSource();
		}, socketDelayMs);
	};
	const openSource = () => {
		try {
			const u = new URL('/eventos', BASE_URL);
			u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
			fuente = new WebSocket(u.toString());
			fuente.onmessage = (ev: MessageEvent) => {
				try {
					const p = JSON.parse(String(ev.data)) as { tipo: string; datos?: Record<string, unknown> };
					if (p.tipo === 'ping' || p.tipo === 'pong') return;
					if (p.tipo === 'escribiendo' && typeof p.datos?.conversacion_id === 'string' && p.datos.conversacion_id === activa) {
						avisarEscribiendo();
					} else if (p.tipo === 'mensaje' && typeof p.datos?.conversacion_id === 'string') {
						const cid = p.datos.conversacion_id as string;
						if (cid === activa) {
							const baja = debeBajarAlRecibir(cercaDelFondo());
							void mensajesApi.chat(cid, 50).then((r) => {
								messages = r.mensajes;
								void mensajesApi.marcarLeido(cid).catch(() => {});
								if (baja) void bajar();
							}).catch(() => {});
						}
						void loadInbox();
					}
				} catch {
					// Payload roto se ignora.
				}
			};
			fuente.onerror = () => { retrySocket(); };
			fuente.onclose = () => { retrySocket(); };
			fuente.onopen = () => { sinConexion = false; socketDelayMs = 1000; };
		} catch {
			sinConexion = true;
		}
	};

	onMount(() => {
		return () => {
			socketAlive = false;
			try { fuente?.close(); } catch { /* cerrar nunca tira */ }
			if (socketRetry) clearTimeout(socketRetry);
			socketRetry = null;
			if (escribiendoTimer) clearTimeout(escribiendoTimer);
		};
	});
</script>

<svelte:head><title>Mensajes — Posta</title></svelte:head>

<div class="vista-lienzo mx-auto flex max-w-6xl flex-col px-2 pt-2 sm:px-4">
	{#if sinConexion}
		<p role="status" class="mb-1 bg-ink-100 px-3 py-1 text-center text-caption text-ink-600">Reconectando…</p>
	{/if}
	<div class="grid min-h-0 flex-1 gap-2 md:grid-cols-[340px_1fr]">
		<!-- CI · bandeja -->
		<section aria-label="Bandeja" class="flex min-h-0 flex-col border border-ink-200 bg-paper-raised" class:hidden={mobileInChat} class:md:flex={true}>
			<div class="flex items-center justify-between border-b border-ink-200 px-3 py-2">
				<h1 class="text-title font-bold">MENSAJES</h1>
				<Button variant="ghost" size="sm" onclick={() => (nuevoAbierto = true)} aria-label="Nuevo mensaje"><Icon name="Pencil" /> Nuevo</Button>
			</div>
			<div class="border-b border-ink-200 px-3 py-2">
				<label class="sr-only" for="buscar-chats">Buscar chats</label>
				<input id="buscar-chats" type="search" placeholder="Buscar…" bind:value={textoBusqueda} class="w-full border border-ink-200 bg-paper px-2 py-1 text-body" />
				<Tabs
					tabs={[
						{ id: 'chats', etiqueta: 'Chats' },
						{ id: 'solicitudes', etiqueta: nSolicitudes > 0 ? `Solicitudes (${nSolicitudes})` : 'Solicitudes' }
					]}
					activa={tab}
					oncambio={(id) => (tab = id === 'solicitudes' ? 'solicitudes' : 'chats')}
				/>
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto">
				<EstadoVista
					cargando={loading}
					error={falloCarga ? caida('cargar la bandeja.') : null}
					vacio={visibles.length === 0}
					titleVacio={tab === 'solicitudes' ? 'Sin solicitudes' : 'Todavía no hablaste con nadie.'}
					textVacio={tab === 'solicitudes' ? 'Cuando alguien nuevo te escriba, aparece acá.' : 'Tocá Nuevo para empezar una conversación.'}
					onreintentar={() => loadInbox()}
				>
					<ul>
						{#each visibles as c (c.conversacion_id)}
							<li>
								<button
									type="button"
									onclick={() => abrir(c.conversacion_id)}
									aria-label={`Chat con ${c.con?.username ?? '¿?'}`}
									aria-current={activa === c.conversacion_id}
									class="flex h-[72px] w-full items-center gap-2 border-b border-ink-100 px-3 text-left hover:bg-paper"
									class:bg-brand-soft={activa === c.conversacion_id}
								>
									<Avatar username={c.con?.username ?? '?'} fotoUrl={c.con?.foto_url} tamano={40} />
									<span class="min-w-0 flex-1">
										<span class="flex items-baseline justify-between gap-2">
											<strong class="truncate text-body" class:font-bold={c.no_leidos > 0}>{c.con?.username ?? '¿?'}</strong>
											<time class="shrink-0 text-micro text-ink-600">{c.ultimo_mensaje ? shortTime(c.ultimo_mensaje.created_at) : ''}</time>
										</span>
										<span class="flex items-center justify-between gap-2">
											<span class="truncate text-caption text-ink-600" class:font-bold={c.no_leidos > 0}>{c.solicitud ? 'Te escribió por primera vez' : (c.ultimo_mensaje?.cuerpo ?? '(vacía)')}</span>
											{#if c.no_leidos > 0}
												<span class="flex h-5 min-w-5 shrink-0 items-center justify-center  bg-brand px-1 text-micro text-white">{c.no_leidos}</span>
											{/if}
										</span>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			</div>
		</section>

		<!-- CC · hilo -->
		<section aria-label="Conversación" class="min-h-0 flex-col border border-ink-200 bg-paper-raised" class:hidden={!mobileInChat} class:flex={true} class:md:flex={true}>
			{#if !activa && !para}
				<div class="flex flex-1 items-center justify-center p-6 text-center text-body text-ink-600">
					<p>Elegí una conversación.</p>
				</div>
			{:else}
				<!-- AC · cabecera -->
				<div class="flex items-center gap-2 border-b border-ink-200 px-3 py-2">
					<button type="button" class=" px-2 py-1 md:hidden" aria-label="Volver a la bandeja" onclick={() => (mobileInChat = false)}><Icon name="ArrowLeft" /></button>
					<Avatar username={otro || '?'} fotoUrl={activaConv?.con?.foto_url} tamano={40} />
					<div class="min-w-0 flex-1">
						<p class="truncate font-bold text-body">{otro || '…'}</p>
						{#if otro}<p class="truncate text-caption text-ink-600">@{otro}{activaConv?.silenciada ? ' · silenciado' : ''}</p>{/if}
					</div>
					{#if layaOn}
						<Button variant="ghost" size="sm" onclick={() => (showDigest = !showDigest)} aria-expanded={showDigest}>Resumen</Button>
					{/if}
					<!-- AD · [icono: Ellipsis] -->
					<div class="relative">
						<Button variant="ghost" size="sm" onclick={() => (menuAbierto = !menuAbierto)} aria-label="Opciones del chat" aria-expanded={menuAbierto}><Icon name="Ellipsis" /></Button>
						{#if menuAbierto}
							<ul class="absolute right-0 z-menu w-48 border border-ink-200 bg-paper-raised py-1 shadow">
								<li><button type="button" class="w-full px-3 py-2 text-left text-body hover:bg-paper" onclick={mute}>{activaConv?.silenciada ? 'Dejar de silenciar' : 'Silenciar chat'}</button></li>
								<li><button type="button" class="w-full px-3 py-2 text-left text-body hover:bg-paper" onclick={toggleLaya}>{layaOn ? 'Apagar la IA' : 'Prender la IA'}</button></li>
								<li><a class="block px-3 py-2 text-body hover:bg-paper" href={`/user/${otro}`}>Ver perfil</a></li>
								<li><button type="button" class="w-full px-3 py-2 text-left text-body hover:bg-paper" onclick={() => { menuAbierto = false; modalBloqueo = true; }}>Bloquear</button></li>
								<li><button type="button" class="w-full px-3 py-2 text-left text-body hover:bg-paper" onclick={deleteConversation}>Borrar conversación</button></li>
							</ul>
						{/if}
					</div>
				</div>

				{#if hiloAjeno}
					<div class="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
						<p class="font-bold">No encontrado</p>
						<p class="text-body text-ink-600">Ese chat no existe o no es tuyo.</p>
						<Button variant="secondary" size="sm" onclick={() => { activa = null; mobileInChat = false; }}>Volver</Button>
					</div>
				{:else if loadingThread}
					<p class="flex-1 p-4 text-body text-ink-600">Cargando…</p>
				{:else if falloHilo}
					<div class="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
						<p>Falló la carga del chat.</p>
						<Button variant="secondary" size="sm" onclick={() => activa && abrir(activa)}>Reintentar</Button>
					</div>
				{:else}
					{#if solicitud && !requestedByMe}
						<div class="border-b border-ink-200 bg-brand-soft px-3 py-2 text-body">
							<p>@{otro} no te sigue. ¿Querés hablar con esta persona?</p>
							<div class="mt-1 flex gap-2">
								<Button variant="brand" size="sm" onclick={accept}>Aceptar</Button>
								<Button variant="secondary" size="sm" onclick={reject}>Rechazar</Button>
								<Button variant="ghost" size="sm" onclick={block}>Bloquear</Button>
							</div>
						</div>
					{/if}
					{#if noAcepta}
						<p role="alert" class="border-b border-ink-200 px-3 py-2 text-body">{ERROR_DM_BLOCKED}</p>
					{/if}
					{#if layaOn && signals.alert}
						<p role="alert" class="border-b border-danger bg-paper px-3 py-2 text-body text-danger">Se detectaron señales de estafa en esta conversación: {signals.alert}</p>
					{/if}
					{#if layaOn && signals.deals.length > 0}
						<details class="border-b border-ink-200 bg-paper px-3 py-2 text-body">
							<summary class="cursor-pointer font-bold">Acuerdos ({signals.deals.length})</summary>
							<ul class="mt-1 flex flex-col gap-1">
								{#each signals.deals as d}<li>{d}</li>{/each}
							</ul>
						</details>
					{/if}
					{#if layaOn && showDigest}
						<div class="border-b border-ink-200 bg-brand-soft px-3 py-2 text-body">
							<p class="font-bold">Resumen de la IA ({signals.total} mensajes{signals.since ? ` desde ${labelDia(signals.since)}` : ''})</p>
							{#if signals.alert}<p>Ojo: {signals.alert}</p>{/if}
							{#if signals.deals.length > 0}
								<ul class="mt-1 flex flex-col gap-1">
									{#each signals.deals as d}<li>{d}</li>{/each}
								</ul>
							{:else}<p>Sin acuerdos registrados.</p>{/if}
						</div>
					{/if}
					<div bind:this={hiloEl} role="log" aria-live="polite" aria-label={`Mensajes con ${otro}`} class="min-h-0 flex-1 overflow-y-auto px-3 py-2">
						{#each groups as g (g.dia + g.items[0]?.id)}
							<p class="my-2 text-center text-micro text-ink-600">{labelDia(g.dia)}</p>
							<ul class="flex flex-col gap-1">
								{#each g.items as m (m.id)}
									{@const mio = m.author_id === session.getUserId()}
									<li class="flex" class:justify-end={mio} class:justify-start={!mio}>
										<div
											role="article"
											aria-label={labelMessage(mio, otro, shortTime(m.created_at), m.cuerpo)}
											class="max-w-[75%] px-3 py-1.5 text-body"
											class:bg-brand={mio}
											class:text-white={mio}
											class:bg-paper={!mio}
											class:text-ink={!mio}
										>
											<p class="break-words">{m.cuerpo}</p>
											<p class="text-right text-micro opacity-70">{shortTime(m.created_at)}{m.editado_at ? ' · editado' : ''}</p>
											{#if mio}
												{#if editingId === m.id}
													<div class="mt-1 flex gap-1">
														<input bind:value={editingText} maxlength={MENSAJE_MAX} aria-label="Editar mensaje" class="w-full bg-white/20 px-1 text-body" />
														<button type="button" class="font-bold underline" onclick={saveEdit}>Guardar</button>
														<button type="button" class="underline" onclick={() => (editingId = null)}>Cancelar</button>
													</div>
												{:else}
													<p class="mt-0.5 flex justify-end gap-2 text-micro opacity-80">
														<button type="button" class="underline" onclick={() => startEditing(m)}>Editar</button>
														<button type="button" class="underline" onclick={() => deleteMessage(m.id)}>Borrar</button>
													</p>
												{/if}
											{/if}
										</div>
									</li>
								{/each}
							</ul>
						{/each}
						{#if visto && ultimoPropioId}
							<p class="mt-1 text-right text-micro text-ink-600">Visto</p>
						{/if}
						{#each fallidos as f, i}
							<p role="alert" class="mt-1 border border-danger bg-paper px-2 py-1 text-body text-danger">
								No se envió: {f.body} <button type="button" class="font-bold underline" onclick={() => reintentarFallido(i)}>Reintentar</button>
							</p>
						{/each}
						{#if messages.length === 0 && fallidos.length === 0}
							<p class="mt-4 text-center text-body text-ink-600">Todavía no hay mensajes. Escribí el primero abajo.</p>
						{/if}
					</div>
					{#if escribiendo}
						<p aria-live="polite" class="px-3 text-caption text-ink-600">@{otro} está escribiendo…</p>
					{/if}
					<!-- BC · compositor -->
					<form class="sticky bottom-0 border-t border-ink-200 bg-paper-raised px-3 py-2" onsubmit={(e) => { e.preventDefault(); void send(); }}>
						<label class="sr-only" for="compositor">Escribí tu mensaje</label>
						<textarea
							id="compositor"
							bind:value={body}
							onkeydown={alTeclear}
							rows={Math.min(6, Math.max(1, body.split('\n').length))}
							maxlength={MENSAJE_MAX}
							disabled={!aceptada || enviando}
							placeholder={aceptada ? 'Escribí tu mensaje… (Enter envía)' : 'Aceptá la solicitud para responder'}
							class="max-h-36 w-full resize-none border border-ink-200 bg-paper px-2 py-1 text-body disabled:opacity-50"
						></textarea>
						<div class="mt-1 flex items-center justify-between">
							{#if body.length >= MENSAJE_AVISO}
								<span class="text-micro text-ink-600">{body.length}/{MENSAJE_MAX}</span>
							{:else}
								<span></span>
							{/if}
							<Button type="submit" variant="brand" size="sm" disabled={!body.trim() || enviando || !aceptada}><Icon name="Send" /> {enviando ? 'Enviando…' : 'Enviar'}</Button>
						</div>
					</form>
				{/if}
			{/if}
		</section>
	</div>

	{#if nuevoAbierto}
		<div role="dialog" aria-modal="true" aria-label="Nuevo mensaje" class="fixed inset-0 z-hoja flex items-center justify-center bg-ink-900/50 p-4">
			<form class="w-full max-w-sm bg-paper-raised p-4" onsubmit={(e) => { e.preventDefault(); void createNew(); }}>
				<h2 class="font-bold text-title">Nuevo mensaje</h2>
				<label class="mt-2 block text-body" for="nuevo-para">Para (@usuario)</label>
				<input id="nuevo-para" bind:value={nuevoPara} autocomplete="off" class="mt-1 w-full border border-ink-200 bg-paper px-2 py-1 text-body" />
				<label class="mt-2 block text-body" for="nuevo-texto">Mensaje</label>
				<textarea id="nuevo-texto" bind:value={nuevoTexto} maxlength={MENSAJE_MAX} rows={3} class="mt-1 w-full border border-ink-200 bg-paper px-2 py-1 text-body"></textarea>
				<Botonera
					varianteCancelar="ghost"
					oncancelar={() => (nuevoAbierto = false)}
					confirmar="Enviar"
					tipoConfirmar="submit"
					deshabilitado={!nuevoPara.trim() || !nuevoTexto.trim() || enviando}
				/>
			</form>
		</div>
	{/if}
</div>

	{#if modalBloqueo && otro}
		<BloquearModal
			bind:open={modalBloqueo}
			username={otro}
			fotoUrl={activaConv?.con?.foto_url}
			onbloquear={block}
		/>
	{/if}

<style>
	.hidden { display: none; }
	@media (min-width: 768px) {
		.md\:flex { display: flex; }
	}
</style>
