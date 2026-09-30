<script lang="ts">
	/**
	 * @component Masthead
	 * @description Cabecera editorial del diario: nombre, dateline y acciones
	 *              (espacio de sesión). La navegación de secciones va
	 *              por slot para no acoplar el filtro.
	 *
	 * @prop {string} fecha - Fecha editorial ("viernes 12 de septiembre...").
	 */
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { avisos } from '$lib/stores/avisos.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import { LogOut, Bell } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		/** Línea de fecha del masthead. */
		fecha: string;
		/** Navegación de secciones (tabs). */
		navegacion?: Snippet;
	}

	let { fecha, navegacion }: Props = $props();

	// Propósito: revoca en el backend (limpia la cookie), cierra local y avisa.
	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale: la cookie muere en el servidor al vencer.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
		await goto('/feed');
	}

	// El avatar usa el username real (/auth/me); sin login muestra 'V' genérica.
	let inicial = $derived(session.username ? (session.username[0]?.toUpperCase() ?? 'V') : 'V');
</script>

<div class="masthead-diario border-b border-ink-300 bg-paper px-4 pt-6 pb-3">
	<div class="masthead-rule mx-auto flex max-w-5xl items-end justify-between">
		<div>
			<h1 class="font-display text-5xl font-black tracking-tight text-ink-900 sm:text-6xl">
				Posta
			</h1>
			<p class="mt-2 flex items-center gap-2 text-caption tracking-wide text-ink-600">
				<time class="bg-ink-900 px-2 py-0.5 font-semibold text-paper capitalize">{fecha}</time>
				<span aria-hidden="true">✂ - - - - - - - - - - - - - - - -</span>
				<span>Tu perfil en la ciudad</span>
			</p>
		</div>
		<div class="flex items-center gap-2 pb-1">
			{#if session.autenticado}
				<span
					class="flex h-7 w-7 items-center justify-center bg-brand text-button-sm font-semibold text-on-brand"
					title={session.username || session.userId}
					aria-label={session.username ? `Sesión de ${session.username}` : 'Sesión iniciada'}
				>
					{inicial}
				</span>
				{#if session.username}
					<span class="hidden text-caption text-ink-600 sm:inline">Hola, {session.username}</span>
				{/if}
				<a href="/verify" class="text-caption underline hover:text-brand">Verificar</a>
				<a href="/admin" class="text-caption underline hover:text-brand">Admin</a>
				<a
					href="/notificaciones"
					class="relative text-caption underline hover:text-brand"
					aria-label={avisos.sinLeer > 0 ? `${avisos.sinLeer} avisos sin leer` : 'Avisos'}
				>
					<Bell size={16} strokeWidth={1.75} />
					{#if avisos.sinLeer > 0}
						<span class="absolute -top-2 -right-2 bg-brand px-1 text-caption font-semibold text-on-brand">{avisos.sinLeer}</span>
					{/if}
				</a>
				<Button variant="ghost" size="sm" onclick={salir} aria-label="Cerrar sesión">
					<LogOut size={16} strokeWidth={1.75} />
					<span>Salir</span>
				</Button>
			{:else}
				<Button variant="secondary" size="sm" onclick={() => goto('/register')}>Registrarse</Button>
				<Button variant="brand" size="sm" onclick={() => goto('/login')}>Entrar</Button>
			{/if}
		</div>
	</div>

	{#if navegacion}
		<div class="mx-auto mt-3 max-w-5xl">
			{@render navegacion()}
		</div>
	{/if}
</div>

<style>
	/* Textura de diario: grano fino + líneas de columna apenas visibles. */
	.masthead-diario {
		background-image:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.05 0'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23n)'/%3E%3C/svg%3E"),
			repeating-linear-gradient(90deg, transparent 0 72px, color-mix(in srgb, var(--color-ink-900) 4%, transparent) 72px 73px);
	}
</style>
