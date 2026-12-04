<script lang="ts">
	/**
	 * @component Autorizar
	 * @description Pantalla del dispositivo que ya tiene sesión: muestra qué
	 * navegador pide entrar por QR y lo autoriza. El otro navegador entra solo.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { pareoApi } from '$lib/features/cuenta';
	import { session, toast } from '$lib/stores.svelte';
	import AuthLayout from '$lib/features/cuenta/AuthLayout.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';

	const pareo = page.url.searchParams.get('c') ?? '';

	let cargando = $state(true);
	let agente = $state<string | null>(null);
	let estado = $state<'pendiente' | 'vencido' | 'autorizado' | 'error'>('pendiente');
	let trabajando = $state(false);

	onMount(async () => {
		if (!pareo) {
			estado = 'error';
			cargando = false;
			return;
		}
		try {
			const r = await pareoApi.vista(pareo);
			agente = r.agente;
			estado = r.estado === 'vencido' ? 'vencido' : 'pendiente';
		} catch {
			estado = 'error';
		} finally {
			cargando = false;
		}
	});

	const autorizar = async (): Promise<void> => {
		trabajando = true;
		try {
			const r = await pareoApi.autorizar(pareo);
			if (r.autorizado) {
				estado = 'autorizado';
				toast.show('success', 'Autorizado. Ese navegador ya puede entrar.');
			} else {
				estado = 'vencido';
			}
		} catch {
			estado = 'error';
		} finally {
			trabajando = false;
		}
	};
</script>

<svelte:head><title>Autorizar un dispositivo — Posta</title></svelte:head>

<AuthLayout titulo="Autorizar un dispositivo">
	{#if !session.isAuthenticated()}
		<p class="mt-2 text-body text-ink-600">Para autorizar un navegador necesitás estar dentro de tu cuenta en este dispositivo.</p>
		<div class="mt-3">
			<a
				class="round-md inline-flex min-h-11 items-center bg-brand px-4 font-bold text-white"
				href={`/ingresar?redirect=${encodeURIComponent(`/autorizar?c=${pareo}`)}`}>Ingresar y autorizar</a
			>
		</div>
	{:else if cargando}
		<p class="mt-2 text-body text-ink-600">Leyendo el pedido…</p>
	{:else if estado === 'error'}
		<p role="alert" class="mt-2 text-body text-danger">El pedido no existe o ya se usó.</p>
		<div class="mt-3"><a class="text-caption underline" href="/inicio">Volver a Posta</a></div>
	{:else if estado === 'vencido'}
		<p class="mt-2 text-body text-ink-600">El código venció. Pedí uno nuevo en la otra pantalla.</p>
		<div class="mt-3"><a class="text-caption underline" href="/inicio">Volver a Posta</a></div>
	{:else if estado === 'autorizado'}
		<p class="mt-2 text-body font-bold text-green-700">Autorizado</p>
		<p class="mt-1 text-body text-ink-600">Ese navegador ya está adentro. Podés cerrar esta pantalla.</p>
		<div class="mt-3"><Button variant="secondary" size="sm" onclick={() => void goto('/inicio')}>Ir a Posta</Button></div>
	{:else}
		<p class="mt-2 text-body text-ink-600">Un navegador quiere entrar a tu cuenta. Si no fuiste vos, no autorices.</p>
		{#if agente}
			<p class="mt-3 border border-ink-200 bg-ink-100 px-3 py-2 font-mono text-caption break-all text-ink-700">{agente}</p>
		{/if}
		<div class="mt-4 flex gap-2">
			<Button variant="brand" size="md" loading={trabajando} disabled={trabajando} onclick={() => void autorizar()}>
				Autorizar
			</Button>
			<Button variant="ghost" size="md" onclick={() => void goto('/inicio')}>No, volver</Button>
		</div>
	{/if}
</AuthLayout>
