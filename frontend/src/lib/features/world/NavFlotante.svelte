<!--
TYPE: Functional
ROLE: Sidebar fija izquierda de Feed y Mapa
RESPONSIBILITY: Perfil propio (foto+nombre), Amigos, Grupos, vista contraria y salir
MAIN OPERATION: Navega a cada sección; Amigos y Grupos marcados pronto (sin backend aún)
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Sidebar fija a la izquierda, siempre visible: arriba el
	 *              perfil propio (foto + nombre, va a /user/:username),
	 *              luego Amigos y Grupos (pronto), la vista contraria
	 *              (Mapa/Feed) y Salir abajo con sesión. En móvil es un
	 *              riel de iconos; en desktop muestra etiquetas.
	 */
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { session } from '$lib/stores/session.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';

	interface Props {
		vista: 'feed' | 'mapa';
	}

	let { vista }: Props = $props();

	// Propósito: foto del perfil propio para el avatar; sin sesión no se pide.
	let miFoto: string | null = $state(null);
	onMount(() => {
		if (session.autenticado) worldApi.miFoto().then((r) => (miFoto = r.foto_url));
	});

	function irPerfil() {
		if (session.autenticado && session.username) void goto(`/user/${session.username}`);
		else void goto('/login');
	}

	function alternarVista() {
		void goto(vista === 'feed' ? '/mapa' : '/feed');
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
	}
</script>

<aside
	aria-label="Navegación principal"
	class="fixed top-0 bottom-0 left-0 z-30 flex w-14 flex-col items-stretch gap-1 border-r border-ink-300 bg-paper py-4 sm:w-60 sm:p-4"
>
	<button
		type="button"
		class="flex cursor-pointer flex-col items-center gap-1 px-1 py-2 hover:bg-paper-raised sm:flex-row sm:gap-3 sm:px-3 sm:py-3 sm:text-left"
		aria-label={session.autenticado ? `Mi perfil (${session.username})` : 'Iniciar sesión'}
		title={session.autenticado ? (session.username ?? 'Mi perfil') : 'Iniciar sesión'}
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
				{session.autenticado ? (session.username ?? '?').slice(0, 1).toUpperCase() : '?'}
			</span>
		{/if}
		<span class="hidden max-w-36 truncate text-body font-bold sm:inline">
			{session.autenticado ? session.username : 'Entrar'}
		</span>
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex cursor-not-allowed flex-col items-center gap-1 px-1 py-2 opacity-50 sm:flex-row sm:gap-3 sm:px-3 sm:py-3 sm:text-left"
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m22 0v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="2" />
		</svg>
		<span class="hidden text-body font-bold sm:inline">Amigos</span>
		<span class="hidden text-caption font-normal text-ink-600 sm:ml-auto sm:inline">pronto</span>
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex cursor-not-allowed flex-col items-center gap-1 px-1 py-2 opacity-50 sm:flex-row sm:gap-3 sm:px-3 sm:py-3 sm:text-left"
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
		</svg>
		<span class="hidden text-body font-bold sm:inline">Grupos</span>
		<span class="hidden text-caption font-normal text-ink-600 sm:ml-auto sm:inline">pronto</span>
	</button>
	<button
		type="button"
		class="flex cursor-pointer flex-col items-center gap-1 px-1 py-2 hover:bg-paper-raised sm:flex-row sm:gap-3 sm:px-3 sm:py-3 sm:text-left"
		aria-label={vista === 'feed' ? 'Ir al mapa' : 'Ir al feed'}
		title={vista === 'feed' ? 'Mapa' : 'Feed'}
		onclick={alternarVista}
	>
		{#if vista === 'feed'}
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14"
					stroke="currentColor"
					stroke-width="2"
					stroke-linejoin="round"
				/>
			</svg>
		{:else}
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M4 6h16M4 10h16M4 14h10M4 18h7"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
				/>
			</svg>
		{/if}
		<span class="hidden text-body font-bold sm:inline">{vista === 'feed' ? 'Mapa' : 'Feed'}</span>
	</button>
	{#if session.autenticado}
		<button
			type="button"
			class="mt-auto flex cursor-pointer flex-col items-center gap-1 px-1 py-2 text-caption underline hover:text-brand sm:flex-row sm:px-3 sm:text-left"
			onclick={salir}
		>
			<span class="hidden sm:inline">Salir</span>
			<span class="sm:hidden" aria-hidden="true">✕</span>
		</button>
	{/if}
</aside>
