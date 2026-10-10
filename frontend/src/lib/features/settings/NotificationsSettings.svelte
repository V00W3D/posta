<script lang="ts">
	/**
	 * @component AvisosAjustes
	 * @description Sección Avisos de /ajustes (UI-16): tipos con interruptor
	 * en la app. Guarda en PATCH /me/ajustes.
	 */
	import { onMount } from 'svelte';
	import { caida } from '$lib/voz/messages';
	import { http } from '$lib/core/http';
	import { Rutas } from '$lib/core/rutas';
	import { toast } from '$lib/stores/toast.svelte';
	import { TIPOS_AVISO, patchAvisos, type MapaAvisos } from '$lib/features/settings/notifications-settings';
	import { disablePush, enablePush, readPushState, type PushState } from '$lib/features/settings/push-client';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import Switch from '$lib/design-system/primitives/Switch.svelte';

	let avisos = $state<MapaAvisos | null>(null);
	let push = $state<PushState>('off');
	let pushBusy = $state(false);
	let loading = $state(true);
	let guardando = $state<string | null>(null);
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			const r = await http.get<{ avisos: MapaAvisos }>(Rutas.ReadSettings.path());
			avisos = r.avisos;
		} catch {
			error = caida('cargar tus avisos. Reintentá.');
		} finally {
			loading = false;
		}
		try {
			push = await readPushState();
		} catch {
			push = 'off';
		}
	});

	// Propósito: prende/apaga el push de este navegador; si falla, vuelve atrás y avisa.
	const alCambiarPush = async (valor: boolean) => {
		if (pushBusy) return;
		pushBusy = true;
		error = null;
		try {
			push = valor ? await enablePush() : await disablePush();
			if (valor && push !== 'on') error = 'El navegador no dejó activar el push.';
		} catch {
			push = 'off';
			error = caida('cambiar el push. Reintentá.');
			toast.show('error', caida('cambiar el push. Reintentá.'));
		} finally {
			pushBusy = false;
		}
	};

	// Propósito: guarda el interruptor en el acto; si falla, vuelve atrás y avisa.
	const alCambiar = async (key: string, valor: boolean) => {
		if (!avisos || guardando) return;
		const anterior = avisos[key];
		avisos = { ...avisos, [key]: valor };
		guardando = key;
		error = null;
		try {
			const r = await http.patch<{ avisos: MapaAvisos }>(Rutas.WriteSettings.path(), patchAvisos(avisos, key, valor));
			avisos = r.avisos;
		} catch {
			avisos = { ...avisos, [key]: anterior };
			error = caida('guardar. Reintentá.');
			toast.show('error', caida('guardar. Reintentá.'));
		} finally {
			guardando = null;
		}
	}
</script>

<SettingsSection titulo="Avisos">
	{#if loading}
		<p class="mt-1 text-body text-ink-600">Cargando tus avisos…</p>
	{:else if avisos}
		<ul class="mt-3 flex flex-col divide-y divide-ink-200 border border-ink-300 bg-paper text-body">
			{#each TIPOS_AVISO as t (t.clave)}
				<li class="flex items-center justify-between gap-3 px-3 py-2">
					<p class="font-bold">{t.titulo}</p>
					<Switch checked={!!avisos[t.clave]} onToggle={(v) => void alCambiar(t.clave, v)} disabled={guardando !== null} aria-label={t.titulo} />
				</li>
				{/each}
			</ul>
		{#if error}<p role="alert" class="mt-2 text-body text-danger">{error}</p>{/if}
		<div class="mt-3 flex items-center justify-between gap-3 border border-ink-300 bg-paper px-3 py-2">
			<div>
				<p class="font-bold">Push en este navegador</p>
				{#if push === 'blocked'}
					<p class="text-ink-600">Bloqueado: permitilo en los ajustes del navegador.</p>
				{:else if push === 'unsupported'}
					<p class="text-ink-600">Este navegador no soporta push.</p>
				{:else}
					<p class="text-ink-600">Avisos aunque la app esté cerrada.</p>
				{/if}
			</div>
			<Switch checked={push === 'on'} onToggle={(v) => void alCambiarPush(v)} disabled={pushBusy || push === 'blocked' || push === 'unsupported'} aria-label="Push en este navegador" />
		</div>
		<div class="mt-2"><a class="font-bold underline" href="/notificaciones">Ver mis avisos</a></div>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-danger">{error}</p>
	{/if}
</SettingsSection>
