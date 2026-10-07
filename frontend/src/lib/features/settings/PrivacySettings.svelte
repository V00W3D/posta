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
		<div class="mt-3 flex flex-col gap-4 text-body">
			<div>
				<h3 class="font-display text-base font-bold text-ink-900">IA en tus chats</h3>
				<ul class="mt-2 flex flex-col divide-y divide-ink-200 border border-ink-300 bg-paper">
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Apagar la IA en todos mis chats</p>
							<p class="text-caption text-ink-600">No clasifica tus directos ni muestra resúmenes ni acuerdos.</p>
						</div>
						<Switch bind:checked={ajustes.laya_off} aria-label="Apagar la IA en todos mis chats" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi reputación en mi perfil</p>
							<p class="text-caption text-ink-600">Los demás ven cuántos tratos salieron bien o mal.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_reputacion} aria-label="Mostrar mi reputación en mi perfil" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Prender la Memoria</p>
							<p class="text-caption text-ink-600">Veredictos de tus postas y acuerdos que la IA registra de vos. Solo los ves vos.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_memoria} aria-label="Prender la Memoria" />
					</li>
				</ul>
			</div>
			<div>
				<h3 class="font-display text-base font-bold text-ink-900">Tu cuenta</h3>
				<ul class="mt-2 flex flex-col divide-y divide-ink-200 border border-ink-300 bg-paper">
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Cuenta privada</p>
							<p class="text-caption text-ink-600">Aprobás a cada persona que te sigue.</p>
						</div>
						<Switch bind:checked={ajustes.cuenta_privada} aria-label="Cuenta privada" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">¿Quién puede escribirme?</p>
						</div>
						<select class="border border-ink-300 bg-paper-raised px-2 py-1 text-body" bind:value={ajustes.mensajes_de} aria-label="¿Quién puede escribirme?">
							<option value="todos">Todos</option>
							<option value="seguidos">Gente que sigo</option>
							<option value="nadie">Nadie</option>
						</select>
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Aparecer en las búsquedas</p>
							<p class="text-caption text-ink-600">Tu cuenta sale cuando buscan tu nombre.</p>
						</div>
						<Switch bind:checked={ajustes.aparece_en_busqueda} aria-label="Aparecer en las búsquedas" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi foto</p>
							<p class="text-caption text-ink-600">Se ve en tu perfil.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_foto} aria-label="Mostrar mi foto" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi bio</p>
							<p class="text-caption text-ink-600">Se ve en tu perfil.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_bio} aria-label="Mostrar mi bio" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Visibilidad de mis postas nuevas</p>
							<p class="text-caption text-ink-600">Quién las ve por defecto.</p>
						</div>
						<select class="border border-ink-300 bg-paper-raised px-2 py-1 text-body" bind:value={ajustes.visibilidad_default} aria-label="Visibilidad de mis postas nuevas">
							<option value="publica">Pública</option>
							<option value="seguidores">Seguidores</option>
							<option value="cercanos">Cercanos</option>
							<option value="solo_yo">Solo yo</option>
						</select>
					</li>
				</ul>
			</div>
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
