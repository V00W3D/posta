<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component ExportarDatos
	 * @description Sección Datos de /ajustes (PRIV-03): pide la copia de datos
	 *              con la contraseña actual y muestra el enlace de descarga
	 *              válido por 24 horas. Sin duplicar formularios.
	 */
	import { http, BASE_URL, ApiError } from '$lib/core/http';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { AVISO_COPIA_DIARIA, esLimiteDiarioDeDatos } from '$lib/features/ajustes/datos';

	let password = $state('');
	let enlace = $state<string | null>(null);
	let error = $state<string | null>(null);
	let pidiendo = $state(false);

	// Propósito: pedir la copia con la clave actual; el backend genera el JSON
	// al momento y devuelve el enlace de 24 h. Si falla, muestra el motivo.
	async function pedir() {
		if (pidiendo || !password) return;
		pidiendo = true;
		error = null;
		try {
			const r = await http.post<{ descarga_url: string }>('/me/datos', { password });
			enlace = `${BASE_URL}${r.descarga_url}`;
			password = '';
		} catch (e) {
			if (e instanceof ApiError && e.status === 403) error = 'La contraseña no coincide.';
			else if (e instanceof ApiError && esLimiteDiarioDeDatos(e.status))
				error = AVISO_COPIA_DIARIA;
			else error = caida('generar tu copia. Reintentá.');
		} finally {
			pidiendo = false;
		}
	}
</script>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Descargar mis datos">
	<h2 class="font-display text-lg font-bold text-ink-900">Descargar mis datos</h2>
	<p class="mt-1 text-body text-ink-600">
		Tu perfil, atributos, postas, mensajes, vínculos y guardados en un JSON. El enlace dura 24
		horas y solo sirve para tu cuenta. Podés pedir una copia por día.
	</p>
	{#if enlace}
		<p class="mt-2 text-body text-ink-600">
			Tu archivo está listo (vale 24 horas):
			<a class="font-bold underline" href={enlace}>Descargar mis-datos.json</a>
		</p>
		<div class="mt-2">
			<Button variant="secondary" onclick={() => (enlace = null)}>Pedir otra copia</Button>
		</div>
	{:else}
		<form
			class="mt-3 flex flex-col gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				void pedir();
			}}
		>
			<label class="flex flex-col gap-1 text-body font-bold text-ink-900" for="datos-password">
				Contraseña actual
				<input
					id="datos-password"
					class="rounded border border-ink-300 px-2 py-1 font-normal"
					type="password"
					autocomplete="current-password"
					bind:value={password}
				/>
			</label>
			{#if error}
				<p class="text-body font-bold text-red-700" role="alert">{error}</p>
			{/if}
			<div>
				<Button type="submit" disabled={!password || pidiendo}>
					{pidiendo ? 'Generando…' : 'Pedir mis datos'}
				</Button>
			</div>
		</form>
	{/if}
</section>
