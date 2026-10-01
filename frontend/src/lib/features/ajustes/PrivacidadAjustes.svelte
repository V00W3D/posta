<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component PrivacidadAjustes
	 * @description Sección Privacidad de /ajustes (UI-15 sobre PRIV-04): cuenta privada,
	 *              quién puede escribirme, búsqueda del mapa, foto/bio en el cubo y
	 *              visibilidad por defecto. Guarda en PATCH /me/ajustes.
	 */
	import { onMount } from 'svelte';
	import { http } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	interface Avisos extends Record<string, boolean> {}
	interface Ajustes {
		cuenta_privada: boolean;
		mensajes_de: 'todos' | 'seguidos' | 'nadie';
		aparece_en_busqueda: boolean;
		mostrar_foto: boolean;
		mostrar_bio: boolean;
		visibilidad_default: 'publica' | 'seguidores' | 'cercanos' | 'solo_yo';
		avisos: Avisos;
	}

	const AVISOS_LABELS: Array<[string, string]> = [
		['seguidor_nuevo', 'Nuevo seguidor'],
		['solicitud_seguimiento', 'Solicitud de seguimiento'],
		['solicitud_aceptada', 'Solicitud aceptada'],
		['adhesion', 'Adhesiones'],
		['mensaje_posta', 'Mensajes en mis postas'],
		['mensaje_directo', 'Mensajes directos'],
		['resuelta', 'Posta resuelta'],
		['invitacion_grupo', 'Invitación a grupo'],
		['solicitud_grupo', 'Solicitud de grupo'],
		['moderacion', 'Moderación']
	];

	let ajustes = $state<Ajustes | null>(null);
	let cargando = $state(true);
	let guardando = $state(false);
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			ajustes = await http.get<Ajustes>('/me/ajustes');
		} catch {
			error = 'No se pudieron cargar tus ajustes. Reintentá.';
		} finally {
			cargando = false;
		}
	});

	async function guardar() {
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

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Privacidad">
	<h2 class="font-display text-lg font-bold text-ink-900">Privacidad</h2>
	{#if cargando}
		<p class="mt-1 text-body text-ink-600">Cargando tus ajustes…</p>
	{:else if ajustes}
		<div class="mt-3 flex flex-col gap-3 text-body">
			<label class="flex items-center gap-2">
				<input type="checkbox" role="switch" aria-checked={ajustes.cuenta_privada} bind:checked={ajustes.cuenta_privada} />
				Cuenta privada (aprobar a quien te sigue)
			</label>
			<label class="flex flex-col gap-1">
				¿Quién puede escribirme? (Todos, Gente que sigo, Nadie)
				<select class="rounded border px-2 py-1" bind:value={ajustes.mensajes_de}>
					<option value="todos">Todos</option>
					<option value="seguidos">Gente que sigo</option>
					<option value="nadie">Nadie</option>
				</select>
			</label>
			<label class="flex items-center gap-2">
				<input type="checkbox" role="switch" aria-checked={ajustes.aparece_en_busqueda} bind:checked={ajustes.aparece_en_busqueda} />
				Aparecer en la búsqueda del mapa
			</label>
			<label class="flex items-center gap-2">
				<input type="checkbox" role="switch" aria-checked={ajustes.mostrar_foto} bind:checked={ajustes.mostrar_foto} />
				Mostrar mi foto en mi cubo
			</label>
			<label class="flex items-center gap-2">
				<input type="checkbox" role="switch" aria-checked={ajustes.mostrar_bio} bind:checked={ajustes.mostrar_bio} />
				Mostrar mi bio en mi cubo
			</label>
			<label class="flex flex-col gap-1">
				Visibilidad por defecto de mis postas
				<select class="rounded border px-2 py-1" bind:value={ajustes.visibilidad_default}>
					<option value="publica">Pública</option>
					<option value="seguidores">Seguidores</option>
					<option value="cercanos">Cercanos</option>
					<option value="solo_yo">Solo yo</option>
				</select>
			</label>
			<fieldset class="flex flex-col gap-1">
				<legend class="font-bold">Avisos que recibís</legend>
				{#each AVISOS_LABELS as [clave, titulo] (clave)}
					<label class="flex items-center gap-2">
						<input type="checkbox" role="switch" aria-checked={!!ajustes.avisos[clave]} bind:checked={ajustes.avisos[clave]} />
						{titulo}
					</label>
				{/each}
			</fieldset>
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
