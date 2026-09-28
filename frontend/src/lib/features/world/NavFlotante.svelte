<!--
TYPE: Functional
ROLE: Sidebar fija izquierda de Feed y Mapa
RESPONSIBILITY: Perfil propio (foto+nombre), Amigos, Grupos, vista contraria y salir
MAIN OPERATION: Iconos por defecto; hover expande y muestra etiquetas; Amigos/Grupos pronto
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Sidebar fija a la izquierda: por defecto riel de iconos
	 *              (w-14); al hover se expande (w-60) y muestra etiquetas.
	 *              Arriba el perfil propio (foto + nombre, va a
	 *              /user/:username), luego Amigos y Grupos (pronto), la
	 *              vista contraria (Mapa/Feed) y Salir abajo con sesión.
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

	// Propósito: el hover (aside o vacío) expande el riel y muestra etiquetas.
	let expandida = $state(false);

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
	class="fixed top-0 bottom-0 left-0 z-30 flex flex-col items-stretch gap-1 overflow-hidden border-r border-ink-300 bg-paper py-4 {expandida
		? 'w-60 p-4'
		: 'w-14'} transition-[width] duration-150"
	onmouseenter={() => (expandida = true)}
	onmouseleave={() => (expandida = false)}
>
	<button
		type="button"
		class="flex cursor-pointer items-center gap-1 px-1 py-2 hover:bg-paper-raised {expandida
			? 'flex-row gap-3 px-3 py-3 text-left'
			: 'flex-col'}"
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
		{#if expandida}
			<span class="max-w-36 truncate text-body font-bold">
				{session.autenticado ? session.username : 'Entrar'}
			</span>
		{/if}
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex items-center gap-1 px-1 py-2 opacity-50 {expandida
			? 'flex-row gap-3 px-3 py-3 text-left'
			: 'flex-col'} cursor-not-allowed"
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
		{#if expandida}
			<span class="text-body font-bold">Amigos</span>
			<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
		{/if}
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex items-center gap-1 px-1 py-2 opacity-50 {expandida
			? 'flex-row gap-3 px-3 py-3 text-left'
			: 'flex-col'} cursor-not-allowed"
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
		</svg>
		{#if expandida}
			<span class="text-body font-bold">Grupos</span>
			<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
		{/if}
	</button>
	<button
		type="button"
		class="flex cursor-pointer items-center gap-1 px-1 py-2 hover:bg-paper-raised {expandida
			? 'flex-row gap-3 px-3 py-3 text-left'
			: 'flex-col'}"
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
		{#if expandida}
			<span class="text-body font-bold">{vista === 'feed' ? 'Mapa' : 'Feed'}</span>
		{/if}
	</button>
	{#if session.autenticado}
		<button
			type="button"
			class="mt-auto flex cursor-pointer items-center px-1 py-2 text-caption underline hover:text-brand {expandida
				? 'flex-row px-3 text-left'
				: 'flex-col'}"
			onclick={salir}
		>
			{#if expandida}
				<span>Salir</span>
			{:else}
				<span aria-hidden="true">✕</span>
			{/if}
		</button>
	{/if}
</aside>

<style>
	@media (prefers-reduced-motion: reduce) {
		aside {
			transition: none;
		}
	}
</style>
