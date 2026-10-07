<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component PrivacidadAjustes
	 * @description Sección Privacidad de /ajustes (UI-15 sobre PRIV-04): cuenta privada,
	 * quién puede escribirme, aparecer en búsquedas, foto/bio en el perfil y
	 * visibilidad por defecto. Guarda en PATCH /me/ajustes.
	 */
	import { onMount } from 'svelte';
	import { http } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Switch from '$lib/design-system/primitives/Switch.svelte';

	type Ajustes = {
		laya_off: boolean;
		mostrar_reputacion: boolean;
		mostrar_memoria: boolean;
		cuenta_privada: boolean;
		mensajes_de: 'todos' | 'seguidos' | 'nadie';
		aparece_en_busqueda: boolean;
		mostrar_foto: boolean;
		mostrar_bio: boolean;
		visibilidad_default: 'publica' | 'seguidores' | 'cercanos' | 'solo_yo';
		avisos: Record<string, boolean>;
	};;

	let ajustes = $state<Ajustes | null>(null);
	let loading = $state(true);
	let guardando = $state(false);
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			ajustes = await http.get<Ajustes>('/me/ajustes');
		} catch {
			error = 'No se pudieron cargar tus ajustes. Reintentá.';
		} finally {
			loading = false;
		}
	});

	const guardar = async () => {
		if (!ajustes || guardando) return;
		guardando = true;
		error = null;
		try {
			ajustes = await http.patch<Ajustes>('/me/ajustes', $state.snapshot(ajustes));
			toast.show('success', 'Ajustes guardados');
		} catch (e) {
			error = e instanceof Error ? e.message : caida('guardar. Reintentá.');
		} finally {
			guardando = false;
		}
	}
</script>

<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Privacidad">
	<h2 class="font-display text-lg font-bold text-ink-900">Privacidad</h2>
	{#if loading}
		<p class="mt-1 text-body text-ink-600">Cargando tus ajustes…</p>
	{:else if ajustes}
		<div class="mt-3 flex flex-col gap-3 text-body">
			<Switch bind:checked={ajustes.laya_off} label="Apagar la IA en todos mis chats" />
			<Switch bind:checked={ajustes.mostrar_reputacion} label="Mostrar mi reputación de trato en mi perfil" />
			<Switch bind:checked={ajustes.mostrar_memoria} label="Prender la Memoria (veredictos y tratos que la IA guarda de vos)" />
			<Switch bind:checked={ajustes.cuenta_privada} label="Cuenta privada (aprobar a quien te sigue)" />
			<label class="flex flex-col gap-1">
				¿Quién puede escribirme? (Todos, Gente que sigo, Nadie)
				<select class=" border px-2 py-1" bind:value={ajustes.mensajes_de}>
					<option value="todos">Todos</option>
					<option value="seguidos">Gente que sigo</option>
					<option value="nadie">Nadie</option>
				</select>
			</label>
			<Switch bind:checked={ajustes.aparece_en_busqueda} label="Aparecer en las búsquedas" />
			<Switch bind:checked={ajustes.mostrar_foto} label="Mostrar mi foto en mi perfil" />
			<Switch bind:checked={ajustes.mostrar_bio} label="Mostrar mi bio en mi perfil" />
			<label class="flex flex-col gap-1">
				Visibility por defecto de mis postas
				<select class=" border px-2 py-1" bind:value={ajustes.visibilidad_default}>
					<option value="publica">Pública</option>
					<option value="seguidores">Seguidores</option>
					<option value="cercanos">Cercanos</option>
					<option value="solo_yo">Solo yo</option>
				</select>
			</label>
			<p class="text-body text-ink-600">Los avisos se configuran en <a class="underline" href="/ajustes/avisos">Avisos</a>.</p>
			{#if error}<p role="alert" class="text-body text-red-700">{error}</p>{/if}
			<div><Button onclick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button></div>
		</div>
		<div class="mt-4">
			<a class="font-bold underline" href="/bloqueados">Ver bloqueados y silenciados</a>
		</div>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-red-700">{error}</p>
	{/if}
</section>
