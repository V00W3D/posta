<script lang="ts">
	/**
	 * @component RegisterPage
	 * @description Crea una cuenta (201 {user_id}) y redirige a /login:
	 *              el registro no loguea porque el backend no devuelve token.
	 *              Cada campo muestra su requisito como hint y valida en blur
	 *              (además del submit) contra las reglas del backend.
	 */
	import { goto } from '$app/navigation';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { Eye, EyeOff } from '@lucide/svelte';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let error = $state('');
	let cargando = $state(false);
	let mostrarPassword = $state(false);

	/** Errores por campo (blur); el submit los completa todos. */
	let errores = $state({ username: '', email: '', password: '', firstName: '', lastNames: '' });

	/** "a, b" → ["a", "b"] (el backend pide arreglos de nombres). */
	function comaALista(v: string): string[] {
		return v.split(',').map((p) => p.trim()).filter(Boolean);
	}

	// Propósito: valida un campo suelto para el blur, con las reglas del backend.
	function validarCampo(campo: keyof typeof errores): void {
		switch (campo) {
			case 'username': {
				const v = username.trim();
				errores.username =
					!v ? 'El usuario es obligatorio.' : v.length < 3 || v.length > 30 ? 'De 3 a 30 caracteres.' : '';
				break;
			}
			case 'email': {
				const v = email.trim();
				errores.email =
					!v ? 'El email es obligatorio.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? 'Escribí un email válido.' : '';
				break;
			}
			case 'password':
				errores.password =
					!password ? 'La contraseña es obligatoria.' : password.length < 8 ? 'Mínimo 8 caracteres.' : '';
				break;
			case 'firstName':
				errores.firstName = !firstName.trim() ? 'El nombre es obligatorio.' : '';
				break;
			case 'lastNames':
				errores.lastNames =
					comaALista(lastNames).length === 0 ? 'Al menos un apellido.' : '';
				break;
		}
	}

	/** true si algún campo tiene error (tras validar todos). */
	function hayErrores(): boolean {
		(validarCampo('username'), validarCampo('email'), validarCampo('password'));
		validarCampo('firstName');
		validarCampo('lastNames');
		return Object.values(errores).some(Boolean);
	}

	// Propósito: valida, registra y manda a /login sin guardar sesión.
	async function registrar(event: SubmitEvent) {
		event.preventDefault();
		if (hayErrores()) {
			error = 'Revisá los campos marcados.';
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

	<form onsubmit={registrar} class="space-y-4" novalidate>
		<div>
			<Input label="Usuario" bind:value={username} placeholder="Ej.: juanvecino" required autocomplete="username" error={errores.username} onblur={() => validarCampo('username')} />
			{#if !errores.username}<p class="mt-1 text-caption text-ink-600">De 3 a 30 caracteres.</p>{/if}
		</div>
		<div>
			<Input label="Email" bind:value={email} type="email" placeholder="Ej.: juan@barrio.com" required autocomplete="email" error={errores.email} onblur={() => validarCampo('email')} />
			{#if !errores.email}<p class="mt-1 text-caption text-ink-600">Te escribimos acá si hace falta verificar tu cuenta.</p>{/if}
		</div>
		<div>
			<Field label="Contraseña" required error={errores.password}>
				{#snippet children(id)}
					<div class="relative">
						<input
							id={id}
							type={mostrarPassword ? 'text' : 'password'}
							bind:value={password}
							required
							autocomplete="new-password"
							onblur={() => validarCampo('password')}
							class="field-control pr-10 placeholder:text-ink-600/50 focus:border-brand focus:outline-none {errores.password
								? 'field-control-error'
								: ''}"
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
			{#if !errores.password}<p class="mt-1 text-caption text-ink-600">Mínimo 8 caracteres.</p>{/if}
		</div>
		<div>
			<Input label="Nombre" bind:value={firstName} placeholder="Ej.: Juan" required autocomplete="given-name" error={errores.firstName} onblur={() => validarCampo('firstName')} />
			{#if !errores.firstName}<p class="mt-1 text-caption text-ink-600">Tu nombre de pila.</p>{/if}
		</div>
		<Input label="Segundos nombres (opcional, coma-separados)" bind:value={middleNames} placeholder="Ej.: Carlos, Andrés" autocomplete="additional-name" />
		<div>
			<Input label="Apellidos (coma-separados)" bind:value={lastNames} placeholder="Ej.: Pérez, Gómez" required autocomplete="family-name" error={errores.lastNames} onblur={() => validarCampo('lastNames')} />
			{#if !errores.lastNames}<p class="mt-1 text-caption text-ink-600">Al menos uno, coma-separados si son varios.</p>{/if}
		</div>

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
