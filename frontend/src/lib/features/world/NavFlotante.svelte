<!--
TYPE: Functional
ROLE: Barra de navegación única (desktop lateral, celular inferior)
RESPONSIBILITY: Renderizar destinos.ts filtrados por sesión/rol con contadores
MAIN OPERATION: Navega al destino; el actual va desactivado con aria-current
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Barra fija desde el catálogo único `destinos.ts`: lateral
	 *              en escritorio, inferior en celular. Notificaciones y
	 *              Mensajes muestran contadores sin leer con aria-label.
	 */
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { session } from '$lib/stores/session.svelte';
	import { avisos } from '$lib/stores/avisos.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import { destinosVisibles } from '$lib/features/nav/destinos';

	interface Props {
		vista: 'feed' | 'mapa' | 'guardados' | 'notificaciones' | 'mensajes' | 'perfil' | 'admin';
	}

	let { vista }: Props = $props();

	// Propósito: foto del perfil propio para el avatar; sin sesión no se pide.
	let miFoto: string | null = $state(null);
	// Propósito: sin leer de mensajes (suma de no_leidos de la bandeja).
	let mensajesSinLeer = $state(0);
	onMount(() => {
		if (session.autenticado) {
			worldApi.miFoto().then((r) => (miFoto = r.foto_url)).catch(() => {});
			void refrescarMensajes();
		}
	});

	// Propósito: cuenta los no leídos sin traer los cuerpos (bandeja resumida).
	async function refrescarMensajes() {
		try {
			const { http } = await import('$lib/core/http');
			const r = await http.get<{ conversaciones: Array<{ no_leidos: number }> }>('/mensajes');
			mensajesSinLeer = r.conversaciones.reduce((acc, c) => acc + (c.no_leidos ?? 0), 0);
		} catch {
			// Sin red el contador queda como estaba.
		}
	}

	function irPerfil() {
		if (session.autenticado && session.username) void goto(`/user/${session.username}`);
		else void goto('/login');
	}

	// Propósito: sale local aunque falle la red; avisa con toast.
	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
		await goto('/feed');
	}

	// Propósito: contador con nombre accesible ("3 sin leer"); 0 no se anuncia.
	function badge(n: number): string | null {
		return n > 0 ? `${n} sin leer` : null;
	}

	let destinos = $derived(destinosVisibles({ autenticado: session.autenticado, rol: session.rol }));
</script>

<nav
	aria-label="Navegación principal"
	class="fixed bottom-0 left-0 right-0 z-30 flex flex-row items-stretch gap-1 overflow-x-auto border-t border-ink-300 bg-paper p-2 sm:bottom-0 sm:left-0 sm:right-auto sm:top-0 sm:w-60 sm:flex-col sm:overflow-visible sm:border-r sm:border-t-0 sm:p-4"
>
	{#if session.autenticado}
		<button
			type="button"
			class="hidden min-h-[44px] cursor-pointer flex-row items-center gap-3 px-3 py-3 text-left hover:bg-paper-raised sm:flex"
			aria-label={`Mi perfil (${session.username})`}
			title={session.username ?? 'Mi perfil'}
			onclick={irPerfil}
		>
			{#if miFoto}
				<img
					src={miFoto}
					alt=""
					class="h-9 w-9 shrink-0 rounded-full border border-ink-300 object-cover"
				/>
			{:else}
				<span
					aria-hidden="true"
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-body font-black text-white"
				>
					{(session.username ?? '?').slice(0, 1).toUpperCase()}
				</span>
			{/if}
			<span class="max-w-36 truncate text-body font-bold">
				{session.username}
			</span>
		</button>
	{/if}
	{#each destinos as d (d.id)}
		{@const actual = vista === d.id}
		{@const cuenta = d.id === 'notificaciones' ? avisos.sinLeer : d.id === 'mensajes' ? mensajesSinLeer : 0}
		{@const aviso = badge(cuenta)}
		<button
			type="button"
			disabled={actual}
			aria-disabled={actual ? 'true' : undefined}
			aria-current={actual ? 'page' : undefined}
			aria-label={aviso ? `${d.etiqueta}, ${aviso}` : d.etiqueta}
			class="flex min-h-[44px] min-w-[44px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-2 py-2 text-left sm:flex-none sm:flex-row sm:gap-3 sm:px-3 sm:py-3 {actual
				? 'cursor-default opacity-50'
				: 'hover:bg-paper-raised'}"
			onclick={() => {
				if (!actual) void goto(d.ruta);
			}}
		>
			<span class="text-body font-bold sm:order-2">{d.etiqueta}</span>
			{#if aviso}
				<span
					aria-hidden="true"
					class="order-first rounded-full bg-danger px-2 text-caption font-bold text-white sm:order-3 sm:ml-auto"
				>
					{cuenta > 99 ? '99+' : cuenta}
				</span>
			{/if}
		</button>
	{/each}
	<div class="hidden flex-1 sm:block" aria-hidden="true"></div>
	{#if session.autenticado}
		<button
			type="button"
			class="hidden min-h-[44px] cursor-pointer flex-row items-center gap-2 border border-ink-300 bg-paper-raised px-3 py-2 text-left text-body font-bold hover:border-brand sm:flex"
			onclick={salir}
		>
			<span>Cerrar sesión</span>
		</button>
	{:else}
		<button
			type="button"
			class="hidden min-h-[44px] cursor-pointer flex-row items-center gap-2 border border-ink-900 bg-ink-900 px-3 py-2 text-left text-body font-bold text-paper hover:opacity-90 sm:flex"
			onclick={() => goto('/login')}
		>
			<span>Iniciar sesión</span>
		</button>
		<button
			type="button"
			class="hidden min-h-[44px] cursor-pointer flex-row items-center gap-2 border border-ink-300 bg-paper-raised px-3 py-2 text-left text-body font-bold hover:border-brand sm:flex"
			onclick={() => goto('/register')}
		>
			<span>Regístrate</span>
		</button>
	{/if}
</nav>
