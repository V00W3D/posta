<!--
TYPE: Functional
ROLE: Sidebar fija izquierda de Feed y Mapa
RESPONSIBILITY: Perfil propio, Feed, Mapa, Amigos, Grupos, Configuración y sesión
MAIN OPERATION: Navega; el botón de la vista actual va desactivado; Amigos/Grupos/Config pronto
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Sidebar fija a la izquierda, siempre expandida: perfil
	 *              propio arriba (foto + nombre, va a /user/:username),
	 *              Feed y Mapa separados (el actual desactivado), Amigos,
	 *              Grupos, espacio flexible, Configuración y al final
	 *              Cerrar sesión (o Iniciar sesión o Regístrate sin cuenta).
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

	function ir(v: 'feed' | 'mapa') {
		if (v !== vista) void goto(v === 'feed' ? '/feed' : '/mapa');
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
	class="fixed top-0 bottom-0 left-0 z-30 flex w-60 flex-col items-stretch gap-1 border-r border-ink-300 bg-paper p-4"
>
	<button
		type="button"
		class="flex cursor-pointer flex-row items-center gap-3 px-3 py-3 text-left hover:bg-paper-raised"
		aria-label={session.autenticado ? `Mi perfil (${session.username})` : 'Iniciar sesión'}
		title={session.autenticado ? (session.username ?? 'Mi perfil') : 'Iniciar sesión'}
		onclick={irPerfil}
	>
		{#if session.autenticado}
			<span
				aria-hidden="true"
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-body font-black text-white"
			>
				{(session.username ?? '?').slice(0, 1).toUpperCase()}
			</span>
		{:else}
			<span
				aria-hidden="true"
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-body font-black text-white"
			>
				A
			</span>
		{/if}
		<span class="max-w-36 truncate text-body font-bold">
			{session.autenticado ? session.username : 'Alguien'}
		</span>
	</button>
	<button
		type="button"
		disabled={vista === 'feed'}
		aria-disabled={vista === 'feed' ? 'true' : undefined}
		aria-current={vista === 'feed' ? 'page' : undefined}
		class="flex flex-row items-center gap-3 px-3 py-3 text-left {vista === 'feed'
			? 'cursor-default opacity-50'
			: 'cursor-pointer hover:bg-paper-raised'}"
		onclick={() => ir('feed')}
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M4 6h16M4 10h16M4 14h10M4 18h7"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			/>
		</svg>
		<span class="text-body font-bold">Feed</span>
	</button>
	<button
		type="button"
		disabled={vista === 'mapa'}
		aria-disabled={vista === 'mapa' ? 'true' : undefined}
		aria-current={vista === 'mapa' ? 'page' : undefined}
		class="flex flex-row items-center gap-3 px-3 py-3 text-left {vista === 'mapa'
			? 'cursor-default opacity-50'
			: 'cursor-pointer hover:bg-paper-raised'}"
		onclick={() => ir('mapa')}
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
			/>
		</svg>
		<span class="text-body font-bold">Mapa</span>
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex cursor-not-allowed flex-row items-center gap-3 px-3 py-3 text-left opacity-50"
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
		<span class="text-body font-bold">Amigos</span>
		<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
	</button>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex cursor-not-allowed flex-row items-center gap-3 px-3 py-3 text-left opacity-50"
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
			<rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" />
		</svg>
		<span class="text-body font-bold">Grupos</span>
		<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
	</button>
	<div class="flex-1" aria-hidden="true"></div>
	<button
		type="button"
		disabled
		aria-disabled="true"
		title="Próximamente"
		class="flex cursor-not-allowed flex-row items-center gap-3 px-3 py-3 text-left opacity-50"
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" />
			<path
				d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
			/>
		</svg>
		<span class="text-body font-bold">Configuración</span>
		<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
	</button>
	{#if session.autenticado}
		<button
			type="button"
			class="flex cursor-pointer flex-row items-center gap-2 border border-ink-300 bg-paper-raised px-3 py-2 text-left text-body font-bold hover:border-brand"
			onclick={salir}
		>
			<!-- Icono Lucide "log-out" (ISC): paths exactos de lucide.dev -->
			<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<polyline
					points="16 17 21 12 16 7"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<line
					x1="21"
					x2="9"
					y1="12"
					y2="12"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			<span>Cerrar sesión</span>
		</button>
	{:else}
		<button
			type="button"
			class="flex cursor-pointer flex-row items-center gap-2 border border-ink-900 bg-ink-900 px-3 py-2 text-left text-body font-bold text-paper hover:opacity-90"
			onclick={() => goto('/login')}
		>
			<!-- Icono Lucide "key" (ISC): círculo + dientes exactos de lucide.dev -->
			<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="m15.5 7.5 3 3L22 7l-3-3"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<path
					d="m21 2-9.6 9.6"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<circle cx="7.5" cy="15.5" r="5.5" stroke="currentColor" stroke-width="2" />
			</svg>
			<span>Iniciar sesión</span>
		</button>
		<button
			type="button"
			class="flex cursor-pointer flex-row items-center gap-2 border border-ink-300 bg-paper-raised px-3 py-2 text-left text-body font-bold hover:border-brand"
			onclick={() => goto('/register')}
		>
			<!-- Icono Lucide "user-plus" (ISC): paths exactos de lucide.dev -->
			<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M2 21a8 8 0 0 1 13.292-6"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<circle cx="10" cy="8" r="5" stroke="currentColor" stroke-width="2" />
				<path
					d="M19 16v6m3-3h-6"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			<span>Regístrate</span>
		</button>
	{/if}
</aside>
