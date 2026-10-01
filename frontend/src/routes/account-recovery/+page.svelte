<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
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
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	let email = $state('');
	let error = $state('');
	let cargando = $state(false);
	let enviado = $state(false);

	// Propósito: pide el enlace y muestra siempre el mismo aviso (sin oráculo).
	// Si falla la red, banner de error; el aviso de éxito no distingue cuentas.
	async function pedir(event: SubmitEvent) {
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

<main
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[1fr_auto_1fr] md:grid-rows-[auto_1fr_auto] md:gap-0 md:px-8 md:py-8"
>
	<!-- AI: logotipo -->
	<div class="flex items-center md:[grid-area:1/1]">
		<a href="/" class="font-display text-display-lg text-brand" aria-label="Posta, inicio">posta·</a>
	</div>

	<!-- AC: vacía -->
	<div class="hidden md:block md:[grid-area:1/2]" aria-hidden="true"></div>

	<!-- AD: volver a ingresar -->
	<p
		class="text-caption text-ink-600 max-md:-mt-2 md:[grid-area:1/3] md:justify-self-end md:self-center"
	>
		<a href="/login" class="font-bold text-brand underline hover:text-brand-hover"
			>Volver a ingresar</a
		>
	</p>

	<!-- CI: vacía -->
	<div class="hidden md:block md:[grid-area:2/1]" aria-hidden="true"></div>

	<!-- CC: tarjeta de 400 px -->
	<section
		aria-label="Recuperar contraseña"
		class="w-full md:w-[400px] md:[grid-area:2/2] md:justify-self-center md:self-center md:border md:border-ink-300 md:bg-white md:p-8 md:shadow-sm max-md:-mx-4 max-md:w-[calc(100%+2rem)] max-md:px-4"
	>
		<h1 class="flex items-center gap-2 font-display text-display">
			<Icono nombre="KeyRound" tamano={24} clase="shrink-0 text-brand" />
			{TITULO_PEDIR}
		</h1>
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
	</section>

	<!-- CD: vacía -->
	<div class="hidden md:block md:[grid-area:2/3]" aria-hidden="true"></div>

	<!-- BI: vacía -->
	<div class="hidden md:block md:[grid-area:3/1]" aria-hidden="true"></div>

	<!-- BC: aviso fijo success-soft, idéntico siempre -->
	{#if enviado}
		<p
			role="status"
			class="border border-success bg-success-soft px-3 py-2 text-center text-caption text-success-deep md:[grid-area:3/2] md:mt-6"
		>
			{AVISO_ENLACE_ENVIADO}
		</p>
	{:else}
		<div class="hidden md:block md:[grid-area:3/2]" aria-hidden="true"></div>
	{/if}

	<!-- BD: vacía -->
	<div class="hidden md:block md:[grid-area:3/3]" aria-hidden="true"></div>
</main>
