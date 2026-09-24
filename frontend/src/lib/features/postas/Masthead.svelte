<script lang="ts">
/**
 * @component Masthead
 * @description Cabecera editorial del diario: nombre, dateline y acciones
 *              (tema + espacio de sesión). La navegación de secciones va
 *              por slot para no acoplar el filtro.
 *
 * @prop {string} fecha - Fecha editorial ("viernes 12 de septiembre...").
 */
import ThemeToggle from '$lib/features/postas/ThemeToggle.svelte';
import Button from '$lib/design-system/primitives/Button.svelte';
import { goto } from '$app/navigation';
import { session } from '$lib/stores/session.svelte';
import { toast } from '$lib/stores/toast.svelte';
import { LogOut } from '@lucide/svelte';
import type { Snippet } from 'svelte';

interface Props {
	/** Línea de fecha del masthead. */
	fecha: string;
	/** Navegación de secciones (tabs). */
	navegacion?: Snippet;
}

let { fecha, navegacion }: Props = $props();

// Propósito: cierra la sesión, avisa y vuelve a la cartelera sin sesión.
async function salir() {
	session.logout();
	toast.show('info', 'Sesión cerrada');
	await goto('/');
}

// El avatar usa el username real (LoginOutput); sin login muestra 'V' genérica.
let inicial = $derived(
	session.username ? (session.username[0]?.toUpperCase() ?? 'V') : 'V'
);
</script>

<header class="border-b border-ink-300 bg-paper px-4 pt-5 pb-3">
	<div class="masthead-rule mx-auto flex max-w-5xl items-end justify-between">
		<div>
			<h1 class="font-display text-4xl font-semibold tracking-tight text-ink-900">Posta</h1>
			<p class="mt-1 text-caption tracking-wide text-ink-600 capitalize">
				{fecha} · Cartelera hiperlocal verificada
			</p>
		</div>
		<div class="flex items-center gap-2 pb-1">
			<ThemeToggle />
			{#if session.autenticado}
				<span
					class="flex h-7 w-7 items-center justify-center bg-brand text-[13px] font-semibold text-on-brand"
					title={session.username || session.userId}
					aria-label={session.username
						? `Sesión de ${session.username}`
						: 'Sesión iniciada'}
				>
					{inicial}
				</span>
				{#if session.username}
					<span class="hidden text-caption text-ink-600 sm:inline">Hola, {session.username}</span>
				{/if}
				<a href="/verify" class="text-caption underline hover:text-brand">Verificar</a>
				<a href="/admin" class="text-caption underline hover:text-brand">Admin</a>
				<Button variant="ghost" size="sm" onclick={salir} aria-label="Cerrar sesión">
					<LogOut size={15} />
					<span>Salir</span>
				</Button>
			{:else}
				<Button variant="secondary" size="sm" onclick={() => goto('/register')}>
					Registrarse
				</Button>
				<Button variant="brand" size="sm" onclick={() => goto('/login')}>Entrar</Button>
			{/if}
		</div>
	</div>

	{#if navegacion}
		<div class="mx-auto mt-3 max-w-5xl">
			{@render navegacion()}
		</div>
	{/if}
</header>
