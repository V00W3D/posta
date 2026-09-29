<script lang="ts">
	/**
	 * @component AccountRecoveryPage
	 * @description Recupero en dos pasos contra el backend real: 1) pide el
	 *              token al email (POST /recovery/request, siempre 200 sin
	 *              oráculo), 2) resetea la clave con el token (POST
	 *              /recovery/reset con clave fuerte). Plana editorial.
	 */
	import { goto } from '$app/navigation';
	import { recoveryApi, authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { validateEmail, validatePassword, passwordChecks } from '$lib/utils/validation';
	import { CircleCheck, Circle, KeyRound } from '@lucide/svelte';

	let paso = $state<1 | 2>(1);
	let email = $state('');
	let token = $state('');
	let clave = $state('');
	let confirm = $state('');
	let error = $state('');
	let aviso = $state('');
	let cargando = $state(false);

	let checks = $derived(passwordChecks(clave));
	let fortaleza = $derived(checks.score);
	let okClave = $derived(validatePassword(clave) === null);
	let coinciden = $derived(!confirm || clave === confirm);

	// Propósito: pide el token al email; siempre avanza al paso 2 (sin oráculo).
	async function pedir(event: SubmitEvent) {
		event.preventDefault();
		const mal = validateEmail(email);
		if (mal) {
			error = mal;
			return;
		}
		cargando = true;
		error = '';
		try {
			const r = await recoveryApi.pedir(email.trim());
			paso = 2;
			aviso =
				'Si el email está registrado, te mandamos el token. Revisá el correo y pegalo acá abajo.';
			if (r.expires_in_secs) aviso += ` Vence en ${Math.round(r.expires_in_secs / 60)} minutos.`;
			toast.show('success', 'Pedido enviado. Revisá tu email.');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo pedir el recupero.';
		} finally {
			cargando = false;
		}
	}

	// Propósito: resetea la clave con el token y manda a /login.
	async function resetear(event: SubmitEvent) {
		event.preventDefault();
		const malClave = validatePassword(clave);
		if (!token.trim()) {
			error = 'Pegá el token que te llegó por email.';
			return;
		}
		if (malClave) {
			error = malClave;
			return;
		}
		if (clave !== confirm) {
			error = 'La confirmación no coincide.';
			return;
		}
		cargando = true;
		error = '';
		try {
			await recoveryApi.resetear(token.trim(), clave);
			toast.show('success', 'Clave nueva guardada. Entrá con tu clave nueva.');
			await authApi.login(email.trim(), clave, false).catch(() => null);
			goto('/login');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo cambiar la clave.';
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Recuperar contraseña — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader
		titulo="Recuperar contraseña"
		bajada={paso === 1
			? 'Te mandamos un token a tu email.'
			: 'Pegá el token y elegí tu clave nueva.'}
		volverHref="/login"
		volverTexto="← Volver al login"
	>
		{#snippet icono()}
			<KeyRound size={30} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	{#if paso === 1}
		<form onsubmit={pedir} class="w-full space-y-4" novalidate>
			<Input
				label="Email de tu cuenta"
				bind:value={email}
				type="email"
				placeholder="Ej.: juan@posta.com"
				required
				autocomplete="email"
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
				{cargando ? 'Enviando…' : 'Mandar token'}
			</Button>
		</form>
	{:else}
		{#if aviso}<p role="status" class="mb-4 max-w-prose text-body text-ink-600">{aviso}</p>{/if}
		<form onsubmit={resetear} class="w-full space-y-4" novalidate>
			<Input
				label="Token del email"
				bind:value={token}
				placeholder="Pegá acá el token"
				required
				autocomplete="one-time-code"
			/>
			<div>
				<PasswordField
					label="Clave nueva"
					bind:value={clave}
					required
					autocomplete="new-password"
				/>
				{#if clave}
					<ul class="mt-2 space-y-1 text-body">
						{#each [['8 caracteres como mínimo', checks.len], ['1 mayúscula', checks.may], ['1 minúscula', checks.min], ['1 número', checks.dig], ['1 caracter especial', checks.esp]] as [texto, ok]}
							<li class="flex items-center gap-2 {ok ? 'text-success' : 'text-ink-600'}">
								{#if ok}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
								{texto}
							</li>
						{/each}
					</ul>
					{#if clave.length >= 8}
						<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
							{#each [1, 2, 3, 4, 5] as nivel}
								<span class="h-1 flex-1 {nivel <= fortaleza ? checks.color : 'bg-ink-200'}"></span>
							{/each}
							<span class="ml-1 text-caption text-ink-600">{checks.etiqueta}</span>
						</div>
					{/if}
					{#if !okClave}<p class="mt-1 text-caption text-danger">
							Falta alguna regla de arriba.
						</p>{/if}
				{/if}
			</div>
			<PasswordField
				label="Repetí la clave nueva"
				bind:value={confirm}
				required
				autocomplete="new-password"
				error={!coinciden ? 'No coincide con la clave nueva.' : ''}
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
				{cargando ? 'Guardando…' : 'Guardar clave nueva'}
			</Button>
			<p class="text-center text-body">
				<button type="button" class="underline hover:text-brand" onclick={() => (paso = 1)}
					>← Pedir otro token</button
				>
			</p>
		</form>
	{/if}
</main>
