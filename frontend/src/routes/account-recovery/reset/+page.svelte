<script lang="ts">
	/**
	 * @component AccountRecoveryResetPage
	 * @description Paso 2 del recupero: elige la clave nueva con el token del
	 *              enlace (/account-recovery/reset?token=…, POST /recovery/reset).
	 *              Éxito: toast y redirección a /login.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { recoveryApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { validatePassword, passwordChecks } from '$lib/utils/validation';
	import { CircleCheck, Circle, KeyRound } from '@lucide/svelte';

	let token = $state(page.url.searchParams.get('token') ?? '');
	let clave = $state('');
	let confirm = $state('');
	let error = $state('');
	let cargando = $state(false);

	let checks = $derived(passwordChecks(clave));
	let fortaleza = $derived(checks.score);
	let okClave = $derived(validatePassword(clave) === null);
	let coinciden = $derived(!confirm || clave === confirm);

	// Propósito: resetea la clave con el token y manda a /login.
	async function resetear(event: SubmitEvent) {
		event.preventDefault();
		if (!token.trim()) {
			error = 'Pegá el token que te llegó por email.';
			return;
		}
		const malClave = validatePassword(clave);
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
			goto('/login');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo cambiar la clave.';
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Elegir clave nueva — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader
		titulo="Elegí tu clave nueva"
		bajada="Pegá el token del enlace y elegí tu clave nueva."
		volverHref="/login"
		volverTexto="← Volver al login"
	>
		{#snippet icono()}
			<KeyRound size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	<form onsubmit={resetear} class="w-full space-y-4" novalidate>
		<Input
			label="Token del email"
			bind:value={token}
			placeholder="Pegá acá el token"
			required
			autocomplete="one-time-code"
		/>
		<div>
			<PasswordField label="Clave nueva" bind:value={clave} required autocomplete="new-password" />
			{#if clave}
				<ul class="mt-2 space-y-1 text-body">
					{#each [['8 caracteres como mínimo', checks.len], ['1 mayúscula', checks.may], ['1 minúscula', checks.min], ['1 número', checks.dig], ['1 caracter especial', checks.esp]] as [texto, ok]}
						<li class="flex items-center gap-2 {ok ? 'text-success' : 'text-ink-600'}">
							{#if ok}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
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
				{#if !okClave}<p class="mt-1 text-caption text-danger">Falta alguna regla de arriba.</p>{/if}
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
			<a href="/account-recovery" class="underline hover:text-brand">← Pedir otro enlace</a>
		</p>
	</form>
</main>
