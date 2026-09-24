<script lang="ts">
	/**
	 * @component RegisterPage
	 * @description Crea una cuenta (201 {user_id}) y redirige a /login:
	 *              el registro no loguea porque el backend no devuelve token.
	 */
	import { goto } from '$app/navigation';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let error = $state('');
	let cargando = $state(false);

	/** "a, b" → ["a", "b"] (el backend pide arreglos de nombres). */
	function comaALista(v: string): string[] {
		return v.split(',').map((p) => p.trim()).filter(Boolean);
	}

	// Propósito: valida, registra y manda a /login sin guardar sesión.
	async function registrar(event: SubmitEvent) {
		event.preventDefault();
		if (!username.trim() || !email.trim() || !password || !firstName.trim() || !lastNames.trim()) {
			error = 'Completá usuario, email, contraseña, nombre y apellidos.';
			return;
		}
		cargando = true;
		error = '';
		try {
			await authApi.register({
				username: username.trim(),
				email: email.trim(),
				password,
				first_name: firstName.trim(),
				middle_names: comaALista(middleNames),
				last_names: comaALista(lastNames)
			});
			toast.show('success', '¡Cuenta creada! Ahora iniciá sesión.');
			await goto('/login');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo crear tu cuenta.';
			toast.show('error', error);
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Registrate — Posta</title></svelte:head>

<main class="mx-auto max-w-md px-4 py-12">
	<p class="type-kicker mb-2">Posta — Tu cuenta</p>
	<h1 class="mb-2 font-display text-3xl">Creá tu cuenta</h1>
	<p class="mb-6 text-body text-ink-600">Publicá como vecino, con tu nombre.</p>

	<form onsubmit={registrar} class="space-y-4">
		<Input label="Usuario" bind:value={username} placeholder="Ej.: juanvecino" required autocomplete="username" />
		<Input label="Email" bind:value={email} type="email" placeholder="Ej.: juan@barrio.com" required autocomplete="email" />
		<Input label="Contraseña" bind:value={password} type="password" required autocomplete="new-password" />
		<Input label="Nombre" bind:value={firstName} placeholder="Ej.: Juan" required autocomplete="given-name" />
		<Input label="Segundos nombres (opcional, coma-separados)" bind:value={middleNames} placeholder="Ej.: Carlos, Andrés" autocomplete="additional-name" />
		<Input label="Apellidos (coma-separados)" bind:value={lastNames} placeholder="Ej.: Pérez, Gómez" required autocomplete="family-name" />

		{#if error}
			<p role="alert" class="text-caption text-danger">{error}</p>
		{/if}

		<Button variant="brand" size="lg" type="submit" loading={cargando} disabled={cargando}>
			{cargando ? 'Creando…' : 'Crear cuenta'}
		</Button>
	</form>

	<p class="mt-6 text-body">
		¿Ya tenés cuenta? <a href="/login" class="underline hover:text-brand">Iniciá sesión</a>
	</p>
	<p class="mt-4 text-body"><a href="/" class="underline hover:text-brand">← Volver a la cartelera</a></p>
</main>
