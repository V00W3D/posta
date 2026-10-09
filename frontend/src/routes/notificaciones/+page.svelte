<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component Page
	 * @description Pantalla de avisos por zonas (UI-19): AI título, AC pestañas
	 * Todos/Sin leer, AD marcar todo + engranaje; CI avatar+icono,
	 * CC filas 72px agrupadas, CD acciones; BC carga de más;
	 * estados vacío/error/en-vivo.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { notificacionesApi, type Notificacion } from '$lib/features/social/api';
	import {
		agruparAvisos,
		destinoAviso,
		filtrarAvisos,
		iconFor,
		type Pestana
	} from '$lib/features/social/notifications';
	import { avisos } from '$lib/stores/notifications.svelte';
	import { session } from '$lib/stores/session.svelte';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { timeAgo } from '$lib/utils/format';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

	// Propósito: iconFor devuelve slugs ('user-plus'); Icono pide nombres
	// PascalCase. Tabla local porque el slug es contrato del backend.
	const ICONO_POR_SLUG: Record<string, IconName> = {
		'user-plus': 'UserPlus',
		'hand-heart': 'HandHeart',
		'message-circle': 'MessageCircle',
		'badge-check': 'BadgeCheck',
		users: 'Users',
		'shield-alert': 'ShieldAlert',
		heart: 'Heart',
		bell: 'Bell'
	};

	const nameIcono = (slug: string): IconName => {
		return ICONO_POR_SLUG[slug] ?? 'Bell';
	}

	const PAGE = 20;
	const recurso = createResource(() => notificacionesApi.listar(PAGE, 0));
	// Propósito: ?tab=sin-leer enlazable (igual que ?orden= del feed); valor
	// inválido cae a todos sin romper.
	const tabInicial = (): Pestana => (page.url.searchParams.get('tab') === 'sin-leer' ? 'sin-leer' : 'todos');
	let pestana = $state<Pestana>(tabInicial());
	const changeTab = (id: string) => {
		pestana = id as Pestana;
		const params = new URLSearchParams(page.url.searchParams);
		if (pestana === 'todos') params.delete('tab');
		else params.set('tab', pestana);
		const qs = params.toString();
		void goto(`/notificaciones${qs ? `?${qs}` : ''}`, { replaceState: true, noScroll: true, keepFocus: true });
	};
	let nuevos = $state(0);
	let items = $state<Notificacion[]>([]);
	let hayMas = $state(false);
	let loadingMore = $state(false);

	const filtrados = $derived(filtrarAvisos(items, pestana));
	const groups = $derived(agruparAvisos(filtrados));

	// Propósito: esperar a session.refresh() del layout; el onMount directo
	// disparaba la carga sin sesión en recarga y caía a estado de error.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (!session.isAuthenticated()) {
				void goto('/login?redirect=/notificaciones');
				return;
			}
			void cargar();
		}
	});

	onMount(() => {
		// En vivo: si llegan avisos nuevos se muestra la píldora sin mover la lista.
		const releases: Array<() => void> = [];
		void import('$lib/events').then(({ eventos: live }) => {
			releases.push(
				live.subscribe(() => {
					nuevos += 1;
					void avisos.actualizar();
				})
			);
		});
		return () => {
			for (const fn of releases) fn();
		};
	});

	const cargar = async (): Promise<void> => {
		await recurso.load();
		items = recurso.getData() ?? [];
		hayMas = items.length >= PAGE;
		nuevos = 0;
	}

	const cargarMas = async (): Promise<void> => {
		if (loadingMore || !hayMas) return;
		loadingMore = true;
		try {
			const pagina = await notificacionesApi.listar(PAGE, items.length);
			items = [...items, ...pagina];
			hayMas = pagina.length >= PAGE;
		} catch {
			toast.show('error', caida('cargar más avisos'));
		} finally {
			loadingMore = false;
		}
	}

	// Propósito: el aviso lleva al objeto y queda leído; si falla el marcado igual navega.
	const abrir = async (n: Notificacion): Promise<void> => {
		if (!n.leida) {
			try {
				await notificacionesApi.marcarLeida(n.id);
				await avisos.actualizar();
				await cargar();
			} catch {
				toast.show('error', caida('marcar como leída'));
			}
		}
		await goto(destinoAviso(n));
	}

	const marcarTodas = async (): Promise<void> => {
		try {
			await notificacionesApi.marcarTodas();
			await avisos.actualizar();
			await cargar();
		} catch {
			toast.show('error', caida('marcar todo como leído'));
		}
	}

	const marcarUna = async (n: Notificacion): Promise<void> => {
		try {
			await notificacionesApi.marcarLeida(n.id);
			await avisos.actualizar();
			await cargar();
		} catch {
			toast.show('error', caida('marcar como leída'));
		}
	}

	const verNuevos = (): void => {
		nuevos = 0;
		void cargar();
	}

	const titulo = (n: Notificacion): string => {
		const actor = n.actor ? `@${n.actor}` : n.actor_id ? '@usuario' : 'Alguien';
		switch (n.tipo) {
			case 'seguidor_nuevo':
				return `${actor} empezó a seguirte`;
			case 'solicitud_seguimiento':
				return `${actor} quiere seguirte`;
			case 'solicitud_aceptada':
				return `${actor} aceptó tu solicitud`;
			case 'adhesion':
				return `${actor} se sumó a tu publicación`;
			case 'mensaje_posta':
				return `${actor} comentó en tu publicación`;
			case 'mensaje_directo':
				return `${actor} te escribió`;
			case 'resuelta':
				return 'Tu publicación se marcó como resuelta';
			case 'invitacion_grupo':
				return `${actor} te invitó a un grupo`;
			case 'solicitud_grupo':
				return `${actor} quiere unirse a tu grupo`;
			case 'amistad':
				return `${actor} quiere ser tu amigo`;
			case 'mejor':
				return `${actor} quiere ser tu mejor amigo`;
			case 'pareja':
				return `${actor} quiere ser tu pareja`;
			case 'moderacion':
				return 'Hay una novedad de moderación';
			default:
				return 'Tenés un aviso nuevo';
		}
	}

	const action = (n: Notificacion): 'solicitud' | 'seguir' | null => {
		if (n.tipo === 'solicitud_seguimiento' || n.tipo === 'solicitud_grupo' || n.tipo === 'invitacion_grupo') return 'solicitud';
		if (n.tipo === 'seguidor_nuevo') return 'seguir';
		return null;
	}
</script>

<svelte:head><title>Avisos — Posta</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<!-- AI · AC · AD -->
	<div class="masthead-rule flex flex-wrap items-center gap-3">
		<h1 class="text-display font-bold">Avisos</h1>
		<Tabs
			tabs={[
				{ id: 'todos', etiqueta: 'Todos' },
				{ id: 'sin-leer', etiqueta: 'Sin leer' }
			]}
			activa={pestana}
			oncambio={changeTab}
		/>
		{#if items.length > 0}
		<div class="flex items-center gap-2">
			<button type="button" class="min-h-[44px] text-body underline" onclick={marcarTodas}>
				Marcar todo como leído
			</button>
			<a href="/ajustes/avisos" aria-label="Ajustes de avisos" class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center">
				<Icon name="Settings" tamano={20} />
			</a>
		</div>
		{/if}
	</div>

	{#if nuevos > 0}
		<div class="mt-3 flex justify-center">
			<button type="button" onclick={verNuevos} class=" bg-brand px-4 py-2 text-body text-on-brand" aria-live="polite">
				<Icon name="ArrowUp" /> {nuevos} aviso{nuevos === 1 ? '' : 's'} nuevo{nuevos === 1 ? '' : 's'}
			</button>
		</div>
	{/if}

	<EstadoVista
		cargando={recurso.getLoading()}
		error={recurso.getError()?.message ?? null}
		vacio={filtrados.length === 0}
		ilustracion="campana"
		titleVacio="No tenés avisos"
		textVacio="Cuando pase algo, lo vas a ver acá."
		onreintentar={() => recurso.reload()}
	>
		<!-- CC: grupos Hoy/Ayer/Semana/Antes -->
		{#each groups as g (g.group)}
			<h2 class="mt-6 mb-2 text-caption font-bold text-ink-600">{g.group}</h2>
			<ul class="space-y-2">
				{#each g.items as n (n.id)}
					<li
						class="flex min-h-[72px] items-center gap-3 border border-ink-200 bg-paper-raised p-2"
						class:bg-brand-soft={!n.leida}
					>
						<!-- CI: avatar + icono de tipo -->
						<div class="relative shrink-0">
							<Avatar username={n.actor ?? ''} tamano={40} />
							<span class="absolute -right-1 -bottom-1  bg-paper-raised p-0.5" aria-hidden="true">
								<Icon name={nameIcono(iconFor(n.tipo))} />
							</span>
						</div>
						<!-- CC: fila -->
						<button type="button" class="min-w-0 flex-1 cursor-pointer text-left" onclick={() => abrir(n)} aria-label={n.leida ? titulo(n) : `${titulo(n)} (sin leer)`}>
							<span class="block truncate text-body" class:font-bold={!n.leida}>{titulo(n)}</span>
							<span class="block text-caption text-ink-600">{timeAgo(n.created_at)}</span>
						</button>
						{#if !n.leida}<span class="h-2 w-2 shrink-0  bg-brand" aria-label="Sin leer"></span>{/if}
						<!-- CD: actiones -->
						{#if action(n) === 'solicitud'}
							<span class="flex shrink-0 gap-1">
								<button type="button" class="min-h-[44px] bg-brand px-2 text-caption text-on-brand" onclick={() => abrir(n)}>Aceptar</button>
								<button type="button" class="min-h-[44px] border border-ink-300 px-2 text-caption" onclick={() => marcarUna(n)}>Rechazar</button>
							</span>
						{:else if action(n) === 'seguir'}
							<button type="button" class="min-h-[44px] shrink-0 border border-ink-300 px-2 text-caption" onclick={() => abrir(n)}>Seguir también</button>
						{/if}
						<details class="relative shrink-0">
							<summary class="flex min-h-[44px] min-w-[44px] cursor-pointer list-none items-center justify-center" aria-label="Más acciones"><Icon name="Ellipsis" /></summary>
							<div class="absolute right-0 z-menu w-44 border border-ink-200 bg-paper-raised p-1 shadow-md">
								<button type="button" class="block min-h-[44px] w-full px-2 text-left text-body" onclick={() => marcarUna(n)}>Marcar como leída</button>
								<a href="/ajustes/avisos" class="block px-2 py-2 text-left text-body">Silenciar este tipo</a>
							</div>
						</details>
					</li>
				{/each}
			</ul>
		{/each}
		<!-- BC -->
		{#if hayMas}
			<div class="mt-6 text-center">
				<button type="button" onclick={cargarMas} disabled={loadingMore} class="min-h-[44px] border border-ink-300 px-4 text-body">
					{loadingMore ? 'Cargando…' : 'Cargar más'}
				</button>
			</div>
		{:else}
			<p class="mt-6 text-center text-caption text-ink-600">No hay más avisos.</p>
		{/if}
	</EstadoVista>
</main>
