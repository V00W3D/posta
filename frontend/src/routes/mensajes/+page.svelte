<script lang="ts">
	import {
	caida,
	ERROR_DM_BLOCKED,
	ERROR_DM_NO_ACCOUNT
} from '$lib/voz/messages';
	/**
	 * @component MensajesPage
	 * @description Inbox + hilo de directos (UI-13/SOC-05): buscador,
	 * Chats·Solicitudes, burbujas por día con Visto, compositor
	 * con contador y SSE en vivo sin mover el scroll.
	 * Ajeno da 404; 403 no dice por qué (backend).
	 */
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onSessionSettled, session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import { esApiError } from '$lib/nucleo/http';
	import { mensajesApi, type Conversacion, type LayaSignals, type MensajeDirecto } from '$lib/features/mensajes/api';
	import { downloadThread, type ExportFormat } from '$lib/features/postas/download';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import Modal from '$lib/diseno/primitives/Modal.svelte';
	import Menu from '$lib/diseno/primitives/Menu.svelte';
	import {
		groupByDay,
		debeBajarAlRecibir,
		labelDia,
		labelMessage,
		filtrarInbox,
		shortTime,
		MENSAJE_AVISO,
		MENSAJE_MAX,
		vistoUltimoPropio
	} from '$lib/features/mensajes/chat';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import { shortId } from '$lib/utils';
	import Botonera from '$lib/diseno/primitives/Botonera.svelte';
	import Avatar from '$lib/diseno/primitives/Avatar.svelte';
	import EstadoVista from '$lib/diseno/primitives/ViewState.svelte';
	import { askConfirm } from '$lib/diseno/primitives/confirm.svelte';
	import BloquearModal from '$lib/features/ventanas/BloquearModal.svelte';
	import Inbox from '$lib/features/mensajes/Inbox.svelte';
	import DealPanel, { type DealTerms } from '$lib/features/mensajes/DealPanel.svelte';
	import { displayablePhotoUrl, recordVoice, canRecord, subirMedio, type Grabacion } from '$lib/features/medios';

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
	let recording = $state<Grabacion | null>(null);
	let voiceSecs = $state(0);
	let voiceTimer = $state<ReturnType<typeof setInterval> | null>(null);
	let noAcepta = $state(false);
	let solicitud = $state(false);
	let requestedByMe = $state(false);
	let textoBusqueda = $state('');
	let tab = $state<'chats' | 'solicitudes'>('chats');
	let nuevoAbierto = $state(false);
	let nuevoPara = $state('');
	let nuevoTexto = $state('');
	let escribiendo = $state(false);
	let fallidos = $state<{ body: string }[]>([]);
	let mobileInChat = $state(false);
	let hiloEl = $state<HTMLElement | null>(null);
	let escribiendoTimer: ReturnType<typeof setTimeout> | null = null;
	let editingId = $state<string | null>(null);
	let editingText = $state('');
	let layaOn = $state(true);
	let signals = $state<LayaSignals>({ alert: null, deals: [], total: 0, since: null });
	let deal = $state<DealTerms>({});
	// En el teléfono «Lo acordado» no tiene lugar al costado: arranca cerrado y
	// se abre como hoja desde abajo, encima del chat en vez de comerle el ancho.
	let dealOpen = $state(typeof window === 'undefined' ? true : window.matchMedia('(min-width: 768px)').matches);
	let showDigest = $state(false);
	let volKind = $state('normal');
	let volStatus = $state('abierto');
	let volResult = $state<string | null>(null);
	let volRound = $state(0);
	let volMyVote = $state<boolean | null>(null);
	let volVotes = $state<{ a: boolean | null; b: boolean | null }>({ a: null, b: null });
	let volCanClose = $state(false);
	let volPurpose = $state<{ id: string; zone: string } | null>(null);
	let votando = $state(false);

	let activaConv = $derived(conversations.find((c) => c.conversacion_id === activa) ?? null);
	let otro = $derived(activaConv?.con?.username ?? page.url.searchParams.get('para') ?? '');
	let visibles = $derived(filtrarInbox(conversations, textoBusqueda, tab));
	let nRequests = $derived(conversations.filter((c) => c.solicitud && !c.solicitada_por_mi).length);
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
			if (nRequests > 0 && tab === 'solicitudes') return;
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
			deal = await mensajesApi.acuerdo(id).catch(() => ({}));
			layaOn = r.laya_on ?? true;
			signals = r.laya ?? { alert: null, deals: [], total: 0, since: null };
			volKind = r.kind ?? 'normal';
			volStatus = r.status ?? 'abierto';
			volResult = r.result ?? null;
			volRound = r.round ?? 0;
			volMyVote = r.my_vote ?? null;
			volVotes = r.votes ?? { a: null, b: null };
			volCanClose = r.can_close ?? false;
			volPurpose = r.purpose ?? null;
			showDigest = false;
			solicitud = r.solicitud;
			requestedByMe = r.solicitada_por_mi;
			const ultimo = r.mensajes.length > 0 ? r.mensajes[r.mensajes.length - 1] : undefined;
			if (ultimo) void mensajesApi.marcarLeido(id, ultimo.id).catch(() => {});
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

	// Propósito: nota de voz del micrófono (Opus, como WhatsApp): graba, sube a /medios/ y la manda como audio del mensaje.
	const toggleVoice = async () => {
		if (!otro || !aceptada || enviando) return;
		if (recording) {
			const g = recording;
		recording = null;
		if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; }
		enviando = true;
		try {
			const archivo = await g.parar();
			const m = await subirMedio(archivo);
			const r = await mensajesApi.enviar(otro, body.trim(), m.url);
			body = '';
			if (!activa) {
				await loadInbox();
				await abrir(r.conversacion_id);
			} else {
				await abrir(activa);
			}
		} catch (e) {
			toast.show('error', esApiError(e) ? e.message : caida('enviar. Reintentá.'));
		} finally {
			enviando = false;
			voiceSecs = 0;
		}
		return;
	}
		if (!canRecord()) {
			toast.show('error', 'Este navegador no deja usar el micrófono');
		return;
	}
		try {
			recording = await recordVoice();
		voiceSecs = 0;
		voiceTimer = setInterval(() => { voiceSecs += 1; }, 1000);
		} catch {
			recording = null;
		toast.show('error', 'No se pudo usar el micrófono');
		}
	}

	// Propósito: vota el cierre bilateral (VOL-03); el estado llega solo por WS.
	const votar = async (vote: boolean) => {
		if (!activa || votando) return;
		votando = true;
		try {
			await mensajesApi.votar(activa, vote);
			await abrir(activa);
		} catch (e) {
			toast.show('error', esApiError(e) ? e.message : caida('votar. Reintentá.'));
		} finally {
			votando = false;
		}
	}

	// Propósito: archiva el volátil tras un intento caído (VOL-03).
	const closeChat = async () => {
		if (!activa || votando) return;
		votando = true;
		try {
			await mensajesApi.closeChat(activa);
			await abrir(activa);
		} catch (e) {
			toast.show('error', esApiError(e) ? e.message : caida('cerrar el chat. Reintentá.'));
		} finally {
			votando = false;
		}
	}

	// Propósito: editar/borrar mensajes propios del hilo (SOC-11); ajeno da 404 idéntico.
	const startEditing = (m: MensajeDirecto) => {
		editingId = m.id;
		editingText = m.cuerpo;
	}

	const saveEdit = async () => {
		if (!editingId || !editingText.trim()) return;
		const id = editingId;
		const texto = editingText.trim();
		await toast.withToast(async () => {
			await mensajesApi.editar(id, texto);
			editingId = null;
			editingText = '';
			if (activa) await abrir(activa);
		}, null, caida('editar el mensaje.'));
	}

	// Propósito: borrar mensaje propio con confirmación (sin Deshacer,
	// igual que borrar post: destructivo pide modal).
	const deleteMessage = async (id: string) => {
		const ok = await askConfirm({
				title: 'Borrar mensaje',
				message: '¿Borrar este mensaje? Esta acción no se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			});
		if (!ok) return;
		await toast.withToast(async () => {
			await mensajesApi.borrar(id);
			if (activa) await abrir(activa);
		}, null, caida('borrar el mensaje.'));
	}

	const accept = async () => {
		if (!activa) return;
		const id = activa;
		await toast.withToast(async () => {
			await mensajesApi.aceptarSolicitud(id);
			solicitud = false;
			requestedByMe = true;
			await loadInbox();
			await tick();
			document.getElementById('compositor')?.focus();
		}, null, caida('aceptar la solicitud.'));
	}

	// Propósito: salir del hilo abierto (rechazar, bloquear o borrar comparten salida).
	const closeThread = async (): Promise<void> => {
		activa = null;
		mobileInChat = false;
		await loadInbox();
	}

	const reject = async () => {
		if (!activa) return;
		const id = activa;
		await toast.withToast(async () => {
			await mensajesApi.rechazarSolicitud(id);
			await closeThread();
		}, 'Solicitud rechazada', caida('rechazar'));
	}

	// Propósito: bloquear pasa por BloquearModal (UI-20) igual que en el
	// perfil: decidir con información + alternativa de silenciar del menú.
	// El modal ya avisa el éxito; acá solo se limpia el hilo.
	let modalBloqueo = $state(false);
	const block = async () => {
		if (!otro) return;
		await mensajesApi.bloquear(otro);
		if (activa) await mensajesApi.estado(activa, { oculta: true }).catch(() => {});
		await closeThread();
	}

	// Propósito: descarga el hilo abierto en JSON/CSV/PDF y cierra el menú.
	const exportChat = (format: Extract<ExportFormat, 'json' | 'csv'>): void => {
		if (!activaConv) return;
		const yo = session.getUserId();
		downloadThread(
			`chat-${shortId(activaConv.conversacion_id, '')}`,
			`Chat con @${otro || '?'}`,
			messages.map((m) => ({
				author: m.author_id === yo ? session.getUsername() || 'yo' : otro || '?',
				date: m.created_at,
				text: m.media_url ? `[audio] ${m.cuerpo}`.trim() : m.cuerpo
			})),
			format
		);
	}

	const toggleLaya = async () => {
		if (!activa) return;
		const id = activa;
		const next = !layaOn;
		await toast.withToast(async () => {
			await mensajesApi.estado(id, { laya: next });
			layaOn = next;
		}, next ? 'IA prendida en este chat' : 'IA apagada en este chat', caida('cambiar la IA.'));
	}

	const mute = async () => {
		if (!activa) return;
		const id = activa;
		const next = !(activaConv?.silenciada ?? false);
		await toast.withToast(async () => {
			await mensajesApi.estado(id, { silenciada: next });
			await loadInbox();
		}, null, caida('silenciar'));
	}

	const deleteConversation = async () => {
		if (!activa) return;
		const id = activa;
		await toast.withToast(async () => {
			await mensajesApi.estado(id, { oculta: true });
			await closeThread();
		}, 'Conversación borrada', caida('borrar'));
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
	// espera redirigía a /ingresar incluso con sesión válida en recarga directa.
	let gate = $state({ done: false });
	$effect(() => {
		onSessionSettled(gate, () => {
			if (!session.isAuthenticated()) {
				void goto('/ingresar?redirect=/mensajes');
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
		});
	});

	// Propósito: el WS en vivo solo existe con sesión (antes se abría hasta
	// para el visitante y caía a 401 con cartel de reconexión espurio).
	// Vivo compartido: un solo WS por pestaña (ver $lib/events). El cartel
	// "Reconectando…" mentía clavado porque este segundo socket peleaba
	// por los 3 lugares del hub y reintentaba sin fallback a sondeo.
	let releaseLive: (() => void) | null = null;
	const handleLiveEvent = (ev: { tipo: string; datos: Record<string, unknown> }): void => {
		if (ev.tipo === 'escribiendo' && typeof ev.datos?.conversacion_id === 'string' && ev.datos.conversacion_id === activa) {
			avisarEscribiendo();
		} else if (ev.tipo === 'acuerdo' && typeof ev.datos?.conversacion_id === 'string' && ev.datos.conversacion_id === activa) {
			const terms = ev.datos.terminos;
			if (terms && typeof terms === 'object') deal = terms as DealTerms;
		} else if ((ev.tipo === 'verificacion' || ev.tipo === 'voto' || ev.tipo === 'cierre') && typeof ev.datos?.conversacion_id === 'string' && ev.datos.conversacion_id === activa) {
			void abrir(activa);
		} else if (ev.tipo === 'mensaje' && typeof ev.datos?.conversacion_id === 'string') {
			const cid = ev.datos.conversacion_id as string;
			if (cid === activa) {
				const baja = debeBajarAlRecibir(cercaDelFondo());
				void mensajesApi.chat(cid, 50).then((r) => {
					messages = r.mensajes;
					const ultimo = r.mensajes.at(-1); if (ultimo) void mensajesApi.marcarLeido(cid, ultimo.id).catch(() => {});
					if (baja) void bajar();
				}).catch(() => {});
			}
			void loadInbox();
		}
	};
	const openSource = () => {
		void import('$lib/events').then(({ eventos: live }) => {
			releaseLive?.();
			releaseLive = live.subscribe(handleLiveEvent);
		});
	};

	onMount(() => {
		return () => {
			releaseLive?.();
			releaseLive = null;
			if (escribiendoTimer) clearTimeout(escribiendoTimer);
		};
	});
</script>

<svelte:head><title>Mensajes — Posta</title></svelte:head>

<div class="vista-lienzo flex flex-col">
	<div class="grid min-h-0 flex-1 md:grid-cols-[1fr_320px]">
		<!-- CI · bandeja -->
		<section aria-label="Inbox" class="flex min-h-0 flex-col border-l border-ink-300 bg-paper-raised md:order-2" class:hidden={mobileInChat} class:md:flex={true}>
			<Inbox
				items={visibles}
				{loading}
				fallo={falloCarga}
				{tab}
				{nRequests}
				active={activa}
				bind:searchText={textoBusqueda}
				onabrir={abrir}
				onnuevo={() => (nuevoAbierto = true)}
				onreintentar={() => loadInbox()}
				ontab={(t) => (tab = t)}
			/>
		</section>

		<!-- CC · hilo -->
		<section aria-label="Conversación" class="min-h-0 flex-col bg-paper-raised md:order-1" class:hidden={!mobileInChat} class:flex={true} class:md:flex={true}>
			{#if !activa && !para}
				<div class="flex flex-1 items-center justify-center p-6 text-center text-body text-ink-600">
					<p>Elegí una conversación.</p>
				</div>
			{:else}
				<!-- AC · cabecera -->
				<div class="flex items-center gap-2 border-b border-ink-200 px-3 py-2">
					<button type="button" class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center md:hidden" aria-label="Volver a la bandeja" onclick={() => (mobileInChat = false)}><Icon name="ArrowLeft" /></button>
					<Avatar username={otro || '?'} fotoUrl={activaConv?.con?.foto_url} tamano={40} />
					<div class="min-w-0 flex-1">
						<p class="truncate font-bold text-body">{otro || '…'}</p>
						{#if otro}<p class="truncate text-caption text-ink-600">@{otro}{activaConv?.silenciada ? ' · silenciado' : ''}</p>{/if}
					</div>
					<!-- En el teléfono estos dos no entran al lado del nombre: van al menú. -->
					{#if layaOn}
						<span class="hidden sm:inline-flex">
							<Button variant="ghost" size="sm" onclick={() => (showDigest = !showDigest)} aria-expanded={showDigest}>Resumen</Button>
						</span>
					{/if}
					{#if !dealOpen}
						<span class="hidden sm:inline-flex">
							<Button variant="ghost" size="sm" onclick={() => (dealOpen = true)}>Acuerdo</Button>
						</span>
					{/if}
					<!-- AD · [icono: Ellipsis] -->
					<Menu
						buttonLabel="Opciones del chat"
						items={[
							...(layaOn ? [{ label: showDigest ? 'Ocultar el resumen' : 'Ver el resumen', action: () => (showDigest = !showDigest) }] : []),
							{ label: 'Ver lo acordado', action: () => (dealOpen = true) },
							{ label: activaConv?.silenciada ? 'Dejar de silenciar' : 'Silenciar chat', action: () => void mute() },
							{ label: layaOn ? 'Apagar la IA' : 'Prender la IA', action: () => void toggleLaya() },
							{ label: 'Ver perfil', action: () => void goto(`/persona/${otro}`) },
							...(activaConv
								? [
										{
											label: 'Exportar',
											action: () => {},
											children: [
												{ label: 'JSON', action: () => exportChat('json') },
												{ label: 'CSV', action: () => exportChat('csv') }
											]
										}
									]
								: []),
							{ label: 'Bloquear', action: () => (modalBloqueo = true) },
							{ label: 'Borrar conversación', danger: true, action: () => void deleteConversation() }
						]}
					/>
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
					{#if volKind === 'volatil' && volStatus === 'verificacion'}
						<div class="border-b border-ink-200 bg-brand-soft px-3 py-2 text-body">
							<p class="font-bold">¿Se completó la operación? (intento {volRound})</p>
							{#if volMyVote !== null}<p class="text-caption text-ink-600">Ya votaste {volMyVote ? 'sí' : 'no'}; podés cambiarlo.</p>{/if}
							<div class="mt-1 flex gap-2">
								<Button variant="brand" size="sm" disabled={votando} onclick={() => void votar(true)}>Sí, se hizo</Button>
								<Button variant="secondary" size="sm" disabled={votando} onclick={() => void votar(false)}>No se hizo</Button>
							</div>
						</div>
					{/if}
					{#if volKind === 'volatil' && volStatus === 'cerrado'}
						<p class="border-b border-ink-200 px-3 py-2 text-body">Chat archivado ({volResult === 'completada' ? 'operación completada' : 'operación cancelada'}). Ya no se puede escribir.</p>
					{/if}
					{#if volKind === 'volatil' && volCanClose && volStatus !== 'cerrado'}
						<div class="border-b border-ink-200 px-3 py-2 text-body">
							<div class="mt-1 flex gap-2">
								<Button variant="secondary" size="sm" disabled={votando} onclick={() => void closeChat()}>Cerrar chat</Button>
							</div>
						</div>
					{/if}
					<div class="flex min-h-0 flex-1">
						<DealPanel terms={deal} zone={volPurpose?.zone} open={dealOpen} onclose={() => (dealOpen = false)} />
						<div class="flex min-h-0 min-w-0 flex-1 flex-col">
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
							{#if m.media_url}
								{@const srcAudio = displayablePhotoUrl(m.media_url)}
								{#if srcAudio}
									<audio controls preload="none" src={srcAudio} class="mt-1 max-w-full" aria-label="Mensaje de voz"></audio>
								{/if}
							{/if}
											<p class="text-right text-micro opacity-70">{shortTime(m.created_at)}{m.editado_at ? ' · editado' : ''}</p>
											{#if mio}
												{#if editingId === m.id}
													<div class="mt-1 flex gap-1">
														<input bind:value={editingText} maxlength={MENSAJE_MAX} aria-label="Editar mensaje" class="w-full bg-white/20 px-1 text-body" />
														<button type="button" class="inline-flex min-h-[24px] items-center font-bold underline" onclick={saveEdit}>Guardar</button>
														<button type="button" class="inline-flex min-h-[24px] items-center underline" onclick={() => (editingId = null)}>Cancelar</button>
													</div>
												{:else}
													<p class="acciones mt-0.5 flex justify-end gap-2 text-micro opacity-80">
														<button type="button" class="inline-flex min-h-[24px] items-center underline" onclick={() => startEditing(m)}>Editar</button>
														<button type="button" class="inline-flex min-h-[24px] items-center underline" onclick={() => deleteMessage(m.id)}>Borrar</button>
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
						<!-- Una sola fila: el campo crece, el micrófono y el envío quedan al pie. -->
						<div class="flex items-end gap-2">
							<textarea
								id="compositor"
								bind:value={body}
								enterkeyhint="send"
								onkeydown={alTeclear}
								rows={Math.min(6, Math.max(1, body.split('\n').length))}
								maxlength={MENSAJE_MAX}
								disabled={!aceptada || enviando || volStatus === 'cerrado'}
								placeholder={volStatus === 'cerrado' ? 'Chat archivado' : aceptada ? 'Escribí tu mensaje…' : 'Aceptá la solicitud para responder'}
								class="round-md max-h-36 min-h-11 min-w-0 flex-1 resize-none border border-ink-200 bg-paper px-3 py-2 text-body disabled:opacity-50"
							></textarea>
							<!-- Con texto va el envío; vacío, el micrófono. Uno solo, del alto del campo. -->
							{#if body.trim()}
								<Button type="submit" variant="brand" size="sm" class="h-11 w-11 shrink-0 px-0" disabled={enviando || !aceptada || volStatus === 'cerrado'} aria-label={enviando ? 'Enviando' : 'Enviar'}><Icon name="Send" /></Button>
							{:else}
								<Button type="button" variant="ghost" size="sm" class="h-11 w-11 shrink-0 px-0" disabled={!aceptada || enviando} aria-label={recording ? 'Terminar y mandar el audio' : 'Grabar nota de voz'} onclick={() => void toggleVoice()}>{#if recording}<span class="text-micro">{voiceSecs}s</span>{:else}<Icon name="Mic" decorativo />{/if}</Button>
							{/if}
						</div>
						{#if body.length >= MENSAJE_AVISO}
							<p class="mt-1 text-micro text-ink-600">{body.length}/{MENSAJE_MAX}</p>
						{:else if recording}
							<p role="status" class="mt-1 text-micro text-danger">Grabando {voiceSecs}s… tocá el micrófono para mandar</p>
						{/if}
					</form>
						</div>
					</div>
				{/if}
			{/if}
		</section>
	</div>

	{#if nuevoAbierto}
		<Modal bind:open={nuevoAbierto} title="Nuevo mensaje">
			<form onsubmit={(e) => { e.preventDefault(); void createNew(); }}>
				<label class="mt-2 block text-body" for="nuevo-para">Para (@usuario)</label>
				<input id="nuevo-para" bind:value={nuevoPara} autocomplete="off" class="round-md mt-1 w-full border border-ink-200 bg-paper px-2 py-1 text-body" />
				<label class="mt-2 block text-body" for="nuevo-texto">Mensaje</label>
				<textarea id="nuevo-texto" bind:value={nuevoTexto} maxlength={MENSAJE_MAX} rows={3} class="round-md mt-1 w-full border border-ink-200 bg-paper px-2 py-1 text-body"></textarea>
				<Botonera
					varianteCancelar="ghost"
					oncancelar={() => (nuevoAbierto = false)}
					confirmar="Enviar"
					tipoConfirmar="submit"
					deshabilitado={!nuevoPara.trim() || !nuevoTexto.trim() || enviando}
				/>
			</form>
		</Modal>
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
	/* Editar/Borrar aparecen al pasar por encima o al enfocar. En un teléfono no
	   hay hover, así que ahí se quedan visibles (y el dedo los toca igual porque
	   cada uno tiene su área táctil de 44). */
	@media (hover: hover) {
		.acciones {
			opacity: 0;
			transition: opacity var(--duration-fast);
		}
		li:hover .acciones,
		li:focus-within .acciones {
			opacity: 0.8;
		}
	}
	.hidden { display: none; }
	@media (min-width: 768px) {
		.md\:flex { display: flex; }
	}
</style>
