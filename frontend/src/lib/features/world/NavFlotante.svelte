<!--
TYPE: Functional
ROLE: Navbar flotante único de Feed y Mapa
RESPONSIBILITY: Switch Feed|Mapa con indicador deslizante + salida de sesión
MAIN OPERATION: Navega entre /feed y /mapa; sale de la sesión (el login va por URL directa)
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Pill flotante arriba-centro: switch [Feed|Mapa] con
	 *              indicador deslizante y salida compacta solo con sesión.
	 *              Sin sesión no hay botón: el login se alcanza desde
	 *              Publicar o por URL directa (/login).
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
	class="nav-flotante pointer-events-auto absolute top-4 left-1/2 z-20 flex w-[min(92vw,480px)] -translate-x-1/2 items-center gap-1 rounded-full bg-ink-900 py-1.5 pr-1.5 pl-1.5 shadow-lg"
>
	<div class="switch relative grid flex-1 grid-cols-2" role="group" aria-label="Cambiar vista">
		<span class="indicador" class:mapa={vista === 'mapa'} aria-hidden="true"></span>
		<button
			type="button"
			class:activo={vista === 'feed'}
			class="relative z-10 min-h-[44px] cursor-pointer rounded-full px-6 text-body font-bold text-paper/70"
			aria-current={vista === 'feed' ? 'page' : undefined}
			onclick={() => ir('feed')}
		>
			Feed
		</button>
		<button
			type="button"
			class:activo={vista === 'mapa'}
			class="relative z-10 min-h-[44px] cursor-pointer rounded-full px-6 text-body font-bold text-paper/70"
			aria-current={vista === 'mapa' ? 'page' : undefined}
			onclick={() => ir('mapa')}
		>
			Mapa
		</button>
	</div>
	{#if session.autenticado}
		<span
			class="hidden max-w-24 truncate text-caption font-bold text-paper/80 sm:inline"
			title={session.username ?? ''}
		>
			{session.username}
		</span>
		<button
			type="button"
			class="min-h-[44px] shrink-0 cursor-pointer rounded-full bg-paper px-4 text-caption font-bold text-ink-900 hover:opacity-90"
			onclick={salir}
		>
			Salir
		</button>
	{/if}
</nav>

<style>
	.indicador {
		position: absolute;
		inset: 0 50% 0 0;
		border-radius: 9999px;
		background: var(--color-paper);
		transition: transform 180ms ease-out;
	}
	.indicador.mapa {
		transform: translateX(100%);
	}
	.switch button.activo {
		color: var(--color-ink-900);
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
