<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component ExportarDatos
	 * @description Sección Datos de /ajustes (PRIV-03): pide la copia de datos
	 * con la contraseña actual y muestra el enlace de descarga
	 * válido por 24 horas. Sin duplicar formularios.
	 */
	import { http, BASE_URL, esApiError } from '$lib/core/http';
	import { Rutas } from '$lib/core/rutas';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import { AVISO_COPIA_DIARIA, esLimiteDiarioDeDatos } from '$lib/features/settings/logic';

	let password = $state('');
	let enlace = $state<string | null>(null);
	let error = $state<string | null>(null);
	let pidiendo = $state(false);

	// Formatos de descarga (el ZIP trae JSON + ambos CSV; el enlace es un solo uso).
	const formats = [
		{ label: 'Descargar mis-datos.json', query: '' },
		{ label: 'Descargar mis-datos.zip (JSON + CSV)', query: '&formato=zip' },
		{ label: 'Descargar postas.csv', query: '&formato=csv-postas' },
		{ label: 'Descargar mensajes.csv', query: '&formato=csv-mensajes' }
	];

	// Propósito: pedir la copia con la clave actual; el backend genera el JSON
	// al momento y devuelve el enlace de 24 h. Si falla, muestra el motivo.
	const pedir = async () => {
		if (pidiendo || !password) return;
		pidiendo = true;
		error = null;
		try {
			const r = await http.post<{ descarga_url: string }>(Rutas.RequestExport.path(), { password });
			enlace = `${BASE_URL}${r.descarga_url}`;
			password = '';
		} catch (e) {
			if (esApiError(e) && e.status === 403) error = 'La contraseña no coincide.';
			else if (esApiError(e) && esLimiteDiarioDeDatos(e.status))
				error = AVISO_COPIA_DIARIA;
			else error = caida('generar tu copia. Reintentá.');
		} finally {
			pidiendo = false;
		}
	}
</script>

<SettingsSection titulo="Descargar mis datos">
	<p class="mt-1 text-body text-ink-600">
		Tu perfil, tus datos, publicaciones, mensajes, contactos y guardados en un archivo. El enlace dura 24
		horas y solo sirve para tu cuenta. Podés pedir una copia por día.
	</p>
	{#if enlace}
		<p class="mt-2 text-body text-ink-600">
			Tu archivo está listo (vale 24 horas, un solo uso: elegí un formato):
		</p>
		<ul class="mt-2 flex flex-col gap-1">
			{#each formats as f}
				<li>
					<a class="font-bold underline" href={`${enlace}${f.query}`}>{f.label}</a>
				</li>
			{/each}
		</ul>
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
					class="field-control w-full font-normal"
					type="password"
					autocomplete="current-password"
					bind:value={password}
				/>
			</label>
			{#if error}
				<p class="text-body font-bold text-danger" role="alert">{error}</p>
			{/if}
			<div>
				<Button type="submit" disabled={!password || pidiendo}>
					{pidiendo ? 'Generando…' : 'Pedir mis datos'}
				</Button>
			</div>
		</form>
	{/if}
</SettingsSection>
