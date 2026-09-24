<script lang="ts">
	/**
	 * @component LoginPage
	 * @description Inicia sesión con identidad + contraseña y guarda el token
	 *              (localStorage con "recuérdame", sessionStorage sin él).
	 */
	import { goto } from '$app/navigation';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { Eye, EyeOff } from '@lucide/svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let cargando = $state(false);
	let mostrarPassword = $state(false);

	// Propósito: valida, pide el token, lo persiste y vuelve a la cartelera.
	async function entrar(event: SubmitEvent) {
		event.preventDefault();
		if (!identidad.trim() || !password) {
			error = 'Completá tu identidad y tu contraseña.';
			return;
		}
		cargando = true;
		error = '';
		try {
			const r = await authApi.login(identidad.trim(), password);
			session.login(r.token, r.user_id, recordar);
			toast.show('success', `Hola, ${identidad.trim()}`);
			await goto('/');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No pudiste entrar, probá de nuevo.';
			toast.show('error', error);
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Iniciá sesión — Posta</title></svelte:head>

<main class="mx-auto max-w-md px-4 py-12">
	<p class="type-kicker mb-2">Posta — Tu cuenta</p>
	<h1 class="mb-2 font-display text-3xl">Iniciá sesión</h1>
	<p class="mb-6 text-body text-ink-600">Entrá para publicar y gestionar tus postas.</p>

	<form onsubmit={entrar} class="space-y-4">
		<Input label="Usuario o email" bind:value={identidad} placeholder="Ej.: juanvecino" required autocomplete="username" />
		<Field label="Contraseña" required>
			{#snippet children(id)}
				<div class="relative">
					<input
						id={id}
						type={mostrarPassword ? 'text' : 'password'}
						bind:value={password}
						required
						autocomplete="current-password"
						class="field-control pr-10 placeholder:text-ink-600/50 focus:border-brand focus:outline-none"
					/>
					<button
						type="button"
						class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-ink-600 hover:text-ink-900"
						onclick={() => (mostrarPassword = !mostrarPassword)}
						aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
					>
						{#if mostrarPassword}<EyeOff size={17} />{:else}<Eye size={17} />{/if}
					</button>
				</div>
			{/snippet}
		</Field>

		<Field label="Mantené mi sesión">
			{#snippet children(id)}
				<label for={id} class="flex cursor-pointer items-center gap-2 text-body">
					<input id={id} type="checkbox" bind:checked={recordar} class="h-4 w-4 accent-(--color-brand)" />
					Recuérdame en este dispositivo
				</label>
			{/snippet}
		</Field>

		{#if error}
			<p role="alert" class="text-caption text-danger">{error}</p>
		{/if}

		<Button variant="brand" size="lg" type="submit" loading={cargando} disabled={cargando}>
			{cargando ? 'Entrando…' : 'Entrar'}
		</Button>
	</form>

	<p class="mt-6 text-body">
		¿No tenés cuenta? <a href="/register" class="underline hover:text-brand">Registrate</a>
	</p>
	<p class="mt-1 text-body">
		¿Olvidaste tu contraseña? <a href="/account-recovery" class="underline hover:text-brand">Recuperación próximamente</a>
	</p>
	<p class="mt-4 text-body"><a href="/" class="underline hover:text-brand">← Volver a la cartelera</a></p>
</main>
