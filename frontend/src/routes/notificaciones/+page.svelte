<script lang="ts">
	/**
	 * @component Page
	 * @description Lista de avisos propios (SOC-06): tocar va al objeto,
	 *              marcar leída o todas como leídas.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { notificacionesApi, type Notificacion } from '$lib/features/social/api';
	import { avisos } from '$lib/stores/avisos.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	const recurso = createResource(() => notificacionesApi.listar(20, 0));

	onMount(() => {
		if (!session.autenticado && !session.cargando) void goto('/login?redirect=/notificaciones');
		else void recurso.load();
	});

	// Propósito: el aviso lleva al objeto que lo causó (posta o grupo).
	function destino(n: Notificacion): string {
		if (n.objeto_tipo === 'posta' && n.objeto_id) return `/postas/${n.objeto_id}`;
		if (n.objeto_tipo === 'grupo' && n.objeto_id) return `/grupo/${n.objeto_id}`;
		return '/feed';
	}

	async function abrir(n: Notificacion): Promise<void> {
		if (!n.leida) {
			try {
				await notificacionesApi.marcarLeida(n.id);
				await avisos.actualizar();
				await recurso.reload();
			} catch {
				toast.show('error', 'No se pudo marcar como leída');
			}
		}
		await goto(destino(n));
	}

	async function marcarTodas(): Promise<void> {
		try {
			await notificacionesApi.marcarTodas();
			await avisos.actualizar();
			await recurso.reload();
		} catch {
			toast.show('error', 'No se pudo marcar todo como leído');
		}
	}
</script>

<main class="mx-auto max-w-2xl px-4 py-6">
	<div class="flex items-center justify-between">
		<h1 class="text-title font-bold">Avisos</h1>
		<Button variant="ghost" size="sm" onclick={marcarTodas}>Marcar todas</Button>
	</div>
	{#if recurso.loading}
		<p class="mt-4 text-body text-ink-600">Cargando avisos…</p>
	{:else if recurso.error}
		<p>Hubo un problema. <Button variant="ghost" size="sm" onclick={() => recurso.reload()}>Reintentá</Button></p>
	{:else if !recurso.data?.length}
		<p class="mt-4 text-body text-ink-600">Todavía no tenés avisos.</p>
	{:else}
		<ul class="mt-4 space-y-2">
			{#each recurso.data as n (n.id)}
				<li>
					<button
						class="w-full rounded border p-3 text-left"
						class:font-bold={!n.leida}
						onclick={() => abrir(n)}
					>
						<span class="text-caption text-ink-600">{n.tipo}</span>
						<span class="block text-body">{n.objeto_tipo ?? 'aviso'} · {new Date(n.created_at).toLocaleString('es-AR')}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</main>
