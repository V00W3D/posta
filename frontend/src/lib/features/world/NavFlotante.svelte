<!--
TYPE: Functional
ROLE: Botón hamburguesa flotante + sidebar colapsable
RESPONSIBILITY: Abre un drawer lateral con navegación (vista contraria, grupos, salir)
MAIN OPERATION: Alterna el drawer; cada entrada navega o ejecuta y lo cierra
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Hamburguesa circular abajo-derecha que abre una sidebar
	 *              colapsable (desktop y móvil): ir a la vista contraria
	 *              (Mapa/Feed), Grupos (pronto) y Salir con sesión.
	 *              Cierra con Escape, overlay o al navegar.
	 */
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';

	interface Props {
		vista: 'feed' | 'mapa';
	}

	let { vista }: Props = $props();

	// Propósito: estado del drawer; se cierra solo al navegar o salir.
	let abierto = $state(false);

	function alternarVista() {
		abierto = false;
		void goto(vista === 'feed' ? '/mapa' : '/feed');
	}

	// Propósito: sale local aunque falle la red; avisa con toast.
	async function salir() {
		abierto = false;
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
	}

	// Propósito: Escape cierra el drawer sin navegar.
	function alTecla(e: KeyboardEvent) {
		if (e.key === 'Escape') abierto = false;
	}
</script>

<svelte:window onkeydown={alTecla} />

{#if abierto}
	<div
		class="fixed inset-0 z-30 bg-ink-900/40"
		aria-hidden="true"
		onclick={() => (abierto = false)}
	></div>
	<aside
		class="drawer fixed top-0 bottom-0 left-0 z-30 flex w-[min(80vw,280px)] flex-col gap-1 bg-paper p-4 shadow-lg"
		aria-label="Menú"
	>
		<div class="mb-2 flex items-center justify-between">
			<span class="font-display text-lg font-black">Posta</span>
			<button
				type="button"
				class="cursor-pointer rounded-full px-3 py-2 text-body hover:bg-paper-raised"
				aria-label="Cerrar menú"
				onclick={() => (abierto = false)}
			>
				✕
			</button>
		</div>
		<button
			type="button"
			class="flex cursor-pointer items-center gap-3 rounded-none px-3 py-3 text-left text-body font-bold hover:bg-paper-raised"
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
				Mapa
			{:else}
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<path
						d="M4 6h16M4 10h16M4 14h10M4 18h7"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
					/>
				</svg>
				Feed
			{/if}
		</button>
		<button
			type="button"
			disabled
			aria-disabled="true"
			title="Próximamente"
			class="flex cursor-not-allowed items-center gap-3 rounded-none px-3 py-3 text-left text-body font-bold opacity-50"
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
			Grupos
			<span class="ml-auto text-caption font-normal text-ink-600">pronto</span>
		</button>
		{#if session.autenticado}
			<div class="mt-auto flex items-center justify-between border-t border-ink-300 pt-3">
				<span class="max-w-32 truncate text-caption font-bold" title={session.username ?? ''}>
					{session.username}
				</span>
				<button
					type="button"
					class="cursor-pointer text-caption underline hover:text-brand"
					onclick={salir}
				>
					Salir
				</button>
			</div>
		{/if}
	</aside>
{/if}

<button
	type="button"
	class="pointer-events-auto absolute right-4 bottom-4 z-20 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-ink-900 text-paper shadow-lg hover:opacity-90"
	aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
	aria-expanded={abierto}
	title="Menú"
	onclick={() => (abierto = !abierto)}
>
	<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
		<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
	</svg>
</button>

<style>
	.drawer {
		animation: entra-drawer 180ms ease-out;
	}
	@keyframes entra-drawer {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drawer {
			animation: none;
		}
	}
</style>
