<script lang="ts">
	/**
	 * @component AvisosAjustes
	 * @description Sección Avisos de /ajustes (UI-16): tabla de tipos por canal
	 *              (En la app, Email) con interruptores. Guarda en PATCH /me/ajustes.
	 */
	import { onMount } from 'svelte';
	import { caida } from '$lib/voz/messages';
	import { http } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import { TIPOS_AVISO, patchAvisos, type MapaAvisos } from '$lib/features/settings/notifications-settings';

	let avisos = $state<MapaAvisos | null>(null);
	let cargando = $state(true);
	let guardando = $state<string | null>(null);
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			const r = await http.get<{ avisos: MapaAvisos }>('/me/ajustes');
			avisos = r.avisos;
		} catch {
			error = caida('cargar tus avisos. Reintentá.');
		} finally {
			cargando = false;
		}
	});

	// Propósito: guarda el interruptor en el acto; si falla, vuelve atrás y avisa.
	const alCambiar = async (clave: string, valor: boolean) => {
		if (!avisos || guardando) return;
		const anterior = avisos[clave];
		avisos = { ...avisos, [clave]: valor };
		guardando = clave;
		error = null;
		try {
			const r = await http.patch<{ avisos: MapaAvisos }>('/me/ajustes', patchAvisos(avisos, clave, valor));
			avisos = r.avisos;
		} catch {
			avisos = { ...avisos, [clave]: anterior };
			error = caida('guardar. Reintentá.');
			toast.show('error', caida('guardar. Reintentá.'));
		} finally {
			guardando = null;
		}
	}
</script>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Avisos">
	<h2 class="font-display text-lg font-bold text-ink-900">Avisos</h2>
	{#if cargando}
		<p class="mt-1 text-body text-ink-600">Cargando tus avisos…</p>
	{:else if avisos}
		<table class="mt-3 w-full text-body">
			<thead>
				<tr class="text-left text-caption text-ink-600">
					<th scope="col" class="py-1 pr-2 font-bold">Tipo</th>
					<th scope="col" class="px-2 py-1 font-bold">En la app</th>
					<th scope="col" class="px-2 py-1 font-bold">Email</th>
				</tr>
			</thead>
			<tbody>
				{#each TIPOS_AVISO as t (t.clave)}
					<tr class="border-t border-ink-300">
						<th scope="row" class="py-2 pr-2 text-left font-normal">{t.titulo}</th>
						<td class="px-2 py-2">
							<label class="sr-only" for={`aviso-app-${t.clave}`}>{t.titulo} en la app</label>
							<input
								id={`aviso-app-${t.clave}`}
								type="checkbox"
								role="switch"
								aria-checked={!!avisos[t.clave]}
								checked={!!avisos[t.clave]}
								disabled={guardando === t.clave}
								onchange={(e) => void alCambiar(t.clave, e.currentTarget.checked)}
							/>
						</td>
						<td class="px-2 py-2">
							<label class="sr-only" for={`aviso-email-${t.clave}`}>{t.titulo} por email</label>
							<input
								id={`aviso-email-${t.clave}`}
								type="checkbox"
								role="switch"
								aria-checked="false"
								checked={false}
								disabled
								title="El envío por email todavía no está disponible"
							/>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-2 text-caption text-ink-600">El envío por email todavía no está disponible; esos interruptores se activan cuando exista.</p>
		{#if error}<p role="alert" class="mt-2 text-body text-red-700">{error}</p>{/if}
		<div class="mt-2"><a class="font-bold underline" href="/notificaciones">Ver mis avisos</a></div>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-red-700">{error}</p>
	{/if}
</section>
