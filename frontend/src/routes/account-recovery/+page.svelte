<script lang="ts">
	/**
	 * @component AccountRecoveryPage
	 * @description Paso 1 del recupero: pide el enlace al email (POST
	 *              /recovery/request, siempre 200 sin oráculo). El enlace
	 *              lleva a /account-recovery/reset?token=….
	 */
	import { goto } from '$app/navigation';
	import { recoveryApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { validateEmail } from '$lib/utils/validation';
	import { KeyRound } from '@lucide/svelte';

	let email = $state('');
	let error = $state('');
	let cargando = $state(false);

	// Propósito: pide el enlace al email; siempre muestra el mismo aviso (sin oráculo).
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
			await recoveryApi.pedir(email.trim());
			toast.show('success', 'Si el email existe, te enviamos un enlace.');
			goto('/account-recovery/reset');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo pedir el recupero.';
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Recuperar contraseña — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader
		titulo="Recuperar contraseña"
		bajada="Te mandamos un enlace a tu email."
		volverHref="/login"
		volverTexto="← Volver al login"
	>
		{#snippet icono()}
			<KeyRound size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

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
			{cargando ? 'Enviando…' : 'Mandar enlace'}
		</Button>
		<p class="text-center text-body">
			<a href="/account-recovery/reset" class="underline hover:text-brand"
				>Ya tengo el enlace, quiero poner mi clave nueva</a
			>
		</p>
	</form>
</main>
