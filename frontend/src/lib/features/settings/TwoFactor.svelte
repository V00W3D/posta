<script lang="ts">
	/**
	 * @component TwoFactor
	 * @description Segundo factor TOTP en /ajustes (seguridad): muestra estado,
	 * genera el secreto para la app autenticadora, activa con un código válido
	 * y apaga pidiendo la clave. Sin QR: el secreto se copia a mano.
	 */
	import { onMount } from 'svelte';
	import { twoFactorApi } from '$lib/features/auth';
	import { toast } from '$lib/stores/toast.svelte';
	import { esApiError } from '$lib/core/http';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';

	let loading = $state(true);
	let activo = $state(false);
	let secret = $state<string | null>(null);
	let code = $state('');
	let password = $state('');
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
			code = '';
			toast.show('success', 'Segundo factor activado.');
		} catch {
			error = 'Código incorrecto. Revisá la hora de tu teléfono e intentá de nuevo.';
		} finally {
			trabajando = false;
		}
	}

	const turnOff = async (): Promise<void> => {
		if (!password) {
			error = 'Escribí tu contraseña para confirmar.';
			return;
		}
		trabajando = true;
		error = '';
		try {
			await twoFactorApi.disable(password);
			activo = false;
			confirmingDisable = false;
			password = '';
			toast.show('success', 'Segundo factor apagado.');
		} catch (e) {
			error = esApiError(e) && e.status === 401 ? 'Contraseña incorrecta.' : 'No se pudo apagar. Probá de nuevo.';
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
		<p class="mt-1 text-body text-ink-600">Para apagarlo confirmá tu contraseña. Después ingresás solo con clave.</p>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void turnOff();
			}}
			class="mt-2 flex max-w-70 flex-col gap-2"
		>
			<PasswordField label="Contraseña" bind:value={password} name="password-2fa" required autocomplete="current-password" />
			{#if error}<p role="alert" class="text-caption text-danger">{error}</p>{/if}
			<div class="flex gap-2">
				<Button variant="danger" size="sm" type="submit" loading={trabajando} disabled={trabajando}>Apagar</Button>
				<Button variant="ghost" size="sm" type="button" onclick={() => { confirmingDisable = false; password = ''; error = ''; }}>Cancelar</Button>
			</div>
		</form>
	{:else if secret === null}
		<p class="mt-1 text-body text-ink-600">Agrega un código de 6 dígitos al ingresar, generado por tu app autenticadora (Google Authenticator, Authy o similar).</p>
		{#if error}<p role="alert" class="mt-1 text-caption text-danger">{error}</p>{/if}
		<div class="mt-2">
			<Button variant="secondary" size="sm" loading={trabajando} disabled={trabajando} onclick={() => void start()}>Activar segundo factor</Button>
		</div>
	{:else}
		<p class="mt-1 text-body text-ink-600">Cargá este secreto en tu app autenticadora y después escribí el código que muestra:</p>
		<p class="mt-2 border border-ink-200 bg-ink-100 px-3 py-2 font-mono text-body font-bold break-all text-ink-900">{secret}</p>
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
				<Button variant="ghost" size="sm" type="button" onclick={() => { secret = null; code = ''; error = ''; }}>Cancelar</Button>
			</div>
		</form>
	{/if}
</SettingsSection>
