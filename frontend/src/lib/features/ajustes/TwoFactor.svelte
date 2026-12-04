<script lang="ts">
	/**
	 * @component TwoFactor
	 * @description Segundo factor TOTP en /ajustes (seguridad): muestra estado,
	 * genera el secreto para la app autenticadora, activa con un código válido
	 * y apaga pidiendo la clave. Sin QR: el secreto se copia a mano.
	 */
	import { onMount } from 'svelte';
	import { twoFactorApi } from '$lib/features/cuenta';
	import { toast } from '$lib/stores.svelte';
	import { esApiError } from '$lib/nucleo/http';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Input from '$lib/diseno/primitives/Input.svelte';
	import SettingsSection from '$lib/diseno/primitives/SettingsSection.svelte';
	import Qr from '$lib/diseno/primitives/Qr.svelte';

	let loading = $state(true);
	let activo = $state(false);
	let secret = $state<string | null>(null);
	let url = $state<string | null>(null);
	let code = $state('');
	let confirmingDisable = $state(false);
	let trabajando = $state(false);
	let error = $state('');

	onMount(async () => {
		try {
			activo = (await twoFactorApi.status()).activo;
		} catch {
			activo = false;
		} finally {
			loading = false;
		}
	});

	const start = async (): Promise<void> => {
		trabajando = true;
		error = '';
		try {
			const r = await twoFactorApi.setup();
			secret = r.secreto;
			url = r.url;
		} catch {
			error = 'No se pudo generar el secreto. Probá de nuevo.';
		} finally {
			trabajando = false;
		}
	}

	const activate = async (): Promise<void> => {
		if (!/^\d{6}$/.test(code.trim())) {
			error = 'Escribí el código de 6 dígitos que muestra tu app.';
			return;
		}
		trabajando = true;
		error = '';
		try {
			await twoFactorApi.enable(code.trim());
			activo = true;
			secret = null;
			url = null;
			code = '';
			toast.show('success', 'Segundo factor activado.');
		} catch {
			error = 'Código incorrecto. Revisá la hora de tu teléfono e intentá de nuevo.';
		} finally {
			trabajando = false;
		}
	}

	const turnOff = async (): Promise<void> => {
		if (!/^\d{6}$/.test(code.trim())) {
			error = 'Escribí el código de 6 dígitos que muestra tu app.';
			return;
		}
		trabajando = true;
		error = '';
		try {
			await twoFactorApi.disable(code.trim());
			activo = false;
			confirmingDisable = false;
			code = '';
			toast.show('success', 'Segundo factor apagado.');
		} catch {
			error = 'Código incorrecto. Revisá la hora de tu teléfono e intentá de nuevo.';
		} finally {
			trabajando = false;
		}
	}
</script>

<SettingsSection titulo="Segundo factor">
	{#if loading}
		<p class="mt-1 text-body text-ink-600">Cargando…</p>
	{:else if activo && !confirmingDisable}
		<p class="mt-1 text-body text-ink-600">Tu cuenta pide un código de tu app autenticadora cada vez que ingresás.</p>
		<p class="mt-1 text-body font-bold text-green-700">Activado</p>
		<div class="mt-2">
			<Button variant="secondary" size="sm" onclick={() => { confirmingDisable = true; error = ''; }}>Apagar</Button>
		</div>
	{:else if activo && confirmingDisable}
		<p class="mt-1 text-body text-ink-600">Para apagarlo escribí el código actual de tu app. Después ingresás solo con clave.</p>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void turnOff();
			}}
			class="mt-2 flex max-w-70 flex-col gap-2"
		>
			<Input label="Código de 6 dígitos" bind:value={code} name="code-2fa-off" required inputmode="numeric" maxlength={6} />
			{#if error}<p role="alert" class="text-caption text-danger">{error}</p>{/if}
			<div class="flex gap-2">
				<Button variant="danger" size="sm" type="submit" loading={trabajando} disabled={trabajando}>Apagar</Button>
				<Button variant="ghost" size="sm" type="button" onclick={() => { confirmingDisable = false; code = ''; error = ''; }}>Cancelar</Button>
			</div>
		</form>
	{:else if secret === null}
		<p class="mt-1 text-body text-ink-600">Sumá un código de 6 dígitos de tu app (Google Authenticator, Authy o similar) al ingresar.</p>
		{#if error}<p role="alert" class="mt-1 text-caption text-danger">{error}</p>{/if}
		<div class="mt-2">
			<Button variant="secondary" size="sm" loading={trabajando} disabled={trabajando} onclick={() => void start()}>Activar segundo factor</Button>
		</div>
	{:else}
		<p class="mt-1 text-body text-ink-600">Escaneá el código con tu app autenticadora y escribí el que muestra.</p>
		{#if url}
			<div class="mt-3 flex justify-center"><Qr texto={url} tamano={200} etiqueta="Código QR para el segundo factor" /></div>
		{/if}
		<details class="mt-2 text-caption">
			<summary class="cursor-pointer text-ink-700">Escribir el secreto a mano</summary>
			<p class="mt-1 border border-ink-200 bg-ink-100 px-3 py-2 font-mono font-bold break-all text-ink-900">{secret}</p>
		</details>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void activate();
			}}
			class="mt-2 flex max-w-70 flex-col gap-2"
		>
			<Input label="Código de 6 dígitos" bind:value={code} name="code-2fa" required autocomplete="one-time-code" inputmode="numeric" maxlength={6} />
			{#if error}<p role="alert" class="text-caption text-danger">{error}</p>{/if}
			<div class="flex gap-2">
				<Button variant="brand" size="sm" type="submit" loading={trabajando} disabled={trabajando}>Confirmar y activar</Button>
				<Button variant="ghost" size="sm" type="button" onclick={() => { secret = null; url = null; code = ''; error = ''; }}>Cancelar</Button>
			</div>
		</form>
	{/if}
</SettingsSection>
