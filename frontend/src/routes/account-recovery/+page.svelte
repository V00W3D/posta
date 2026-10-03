<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component AccountRecoveryPage
	 * @description Pantalla 1 del recupero (UI-05): pide el enlace al email
	 *              (POST /account-recovery). Aviso fijo success-soft idéntico
	 *              exista o no la cuenta (sin oráculo). Zonas: AI logo,
	 *              AD volver a ingresar, CC tarjeta de 400 px, BC aviso.
	 */
	import { recoveryApi } from '$lib/features/auth/api';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { validateEmail } from '$lib/utils/validation';
	import { AVISO_ENLACE_ENVIADO, TITULO_PEDIR } from './recovery-ui';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';

	let email = $state('');
	let error = $state('');
	let cargando = $state(false);
	let enviado = $state(false);

	// Propósito: pide el enlace y muestra siempre el mismo aviso (sin oráculo).
	// Si falla la red, banner de error; el aviso de éxito no distingue cuentas.
	const pedir = async (event: SubmitEvent) => {
		event.preventDefault();
		const mal = validateEmail(email.trim());
		if (mal) {
			error = mal;
			return;
		}
		cargando = true;
		error = '';
		try {
			await recoveryApi.pedir(email.trim());
			enviado = true;
		} catch {
			error = caida('pedir el enlace, probá de nuevo.');
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Recuperar contraseña — Posta</title></svelte:head>

<AuthLayout
	titulo={TITULO_PEDIR}
	enlaceTexto="Volver a ingresar"
	enlaceHref="/login"
	nota={enviado ? AVISO_ENLACE_ENVIADO : ''}
>
		<p class="mt-1 text-body text-ink-600">
			Poné tu email y te mandamos un enlace para elegir una nueva.
		</p>

		<form onsubmit={pedir} class="mt-4 space-y-4" novalidate>
			<Input
				label="Email"
				bind:value={email}
				type="email"
				name="email"
				placeholder="Ej.: juan@posta.com"
				required
				autocomplete="email"
				onfocus={() => (error = '')}
			/>
			{#if error}<ErrorBanner message={error} />{/if}
			<Button
				variant="brand"
				size="md"
				type="submit"
				loading={cargando}
				disabled={cargando}
				class="min-h-[44px] w-full"
			>
				{cargando ? 'Enviando…' : 'Enviar enlace'}
			</Button>
		</form>
</AuthLayout>
