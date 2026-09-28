<!--
TYPE: Functional
ROLE: Navbar flotante único de Feed y Mapa
RESPONSIBILITY: Switch Feed|Mapa con indicador deslizante + sesión compacta
MAIN OPERATION: Navega entre /feed y /mapa; entra o sale de la sesión
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Pill flotante arriba-centro: switch [Feed|Mapa] con
	 *              indicador deslizante y botón compacto de sesión.
	 */
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';

	interface Props {
		vista: 'feed' | 'mapa';
	}

	let { vista }: Props = $props();

	// Propósito: sale local aunque falle la red; la sesión en memoria se
	// limpia igual y se avisa con un toast informativo.
	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
	}

	function ir(destino: 'feed' | 'mapa') {
		if (destino !== vista) void goto(destino === 'feed' ? '/feed' : '/mapa');
	}
</script>

<nav
	aria-label="Navegación principal"
	class="nav-flotante pointer-events-auto absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-ink-300 bg-paper-raised/95 py-1 pr-1 pl-1 shadow-sm backdrop-blur"
>
	<div class="switch relative grid grid-cols-2 rounded-full bg-paper p-0.5" role="group" aria-label="Cambiar vista">
		<span class="indicador" class:mapa={vista === 'mapa'} aria-hidden="true"></span>
		<button
			type="button"
			class:activo={vista === 'feed'}
			class="relative z-10 min-h-[44px] cursor-pointer rounded-full px-4 text-caption font-bold text-ink-600"
			aria-current={vista === 'feed' ? 'page' : undefined}
			onclick={() => ir('feed')}
		>
			Feed
		</button>
		<button
			type="button"
			class:activo={vista === 'mapa'}
			class="relative z-10 min-h-[44px] cursor-pointer rounded-full px-4 text-caption font-bold text-ink-600"
			aria-current={vista === 'mapa' ? 'page' : undefined}
			onclick={() => ir('mapa')}
		>
			Mapa
		</button>
	</div>
	{#if session.autenticado}
		<span
			class="hidden max-w-24 truncate text-caption font-bold text-ink-700 sm:inline"
			title={session.username ?? ''}
		>
			{session.username}
		</span>
		<button
			type="button"
			class="min-h-[44px] cursor-pointer rounded-full bg-ink-900 px-3 text-caption font-bold text-paper hover:opacity-90"
			onclick={salir}
		>
			Salir
		</button>
	{:else}
		<a
			href="/login"
			class="flex min-h-[44px] items-center rounded-full bg-ink-900 px-4 text-caption font-bold text-paper hover:opacity-90"
		>
			Entrar
		</a>
	{/if}
</nav>

<style>
	.switch {
		border: 1px solid var(--color-ink-300);
	}
	.indicador {
		position: absolute;
		inset: 2px 50% 2px 2px;
		border-radius: 9999px;
		background: var(--color-ink-900);
		transition: transform 180ms ease-out;
	}
	.indicador.mapa {
		transform: translateX(100%);
	}
	.switch button.activo {
		color: var(--color-paper);
	}
	@media (prefers-reduced-motion: reduce) {
		.indicador {
			transition: none;
		}
		.nav-flotante,
		.switch button {
			transition: none;
			animation: none;
		}
	}
</style>
