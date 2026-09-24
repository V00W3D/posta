<script lang="ts">
	/**
	 * @component RegisterPage
	 * @description Crea una cuenta (201 {user_id}) y muestra éxito propio
	 *              antes de mandar a /login: el registro no loguea porque
	 *              el backend no devuelve token. Cada campo muestra su
	 *              requisito como hint y valida en blur (además del submit).
	 *              Plana editorial: Cuenta | Persona con hairline vertical.
	 */
	import { goto } from '$app/navigation';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { Eye, EyeOff, TriangleAlert, CircleCheck } from '@lucide/svelte';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let confirm = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let error = $state('');
	let cargando = $state(false);
	let exito = $state(false);
	let mostrarPassword = $state(false);

	/** Errores por campo (blur); el submit los completa todos. */
	let errores = $state({ username: '', email: '', password: '', confirm: '', firstName: '', lastNames: '' });

	/** Fortaleza 0–4: largo, mayús+minús, dígito, símbolo. */
	let fortaleza = $derived(
		(password.length >= 8 ? 1 : 0) +
			(/[a-z]/.test(password) && /[A-Z]/.test(password) ? 1 : 0) +
			(/\d/.test(password) ? 1 : 0) +
			(/[^A-Za-z0-9]/.test(password) ? 1 : 0)
	);
	let etiquetaFuerza = $derived(
		!password ? '' : fortaleza <= 1 ? 'Débil' : fortaleza === 2 ? 'Aceptable' : fortaleza === 3 ? 'Buena' : 'Fuerte'
	);
	let coinciden = $derived(!confirm || password === confirm);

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
			case 'confirm':
				errores.confirm = confirm !== password ? 'No coincide con la contraseña.' : '';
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
		for (const campo of ['username', 'email', 'password', 'confirm', 'firstName', 'lastNames'] as const) {
			validarCampo(campo);
		}
		return Object.values(errores).some(Boolean);
	}

	// Propósito: valida, registra, muestra éxito y manda a /login sin guardar sesión.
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
			exito = true;
			toast.show('success', '¡Cuenta creada! Ahora iniciá sesión.');
			setTimeout(() => goto('/login'), 1200);
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo crear tu cuenta.';
			toast.show('error', error);
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Registrate — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-4xl px-4 py-8">
	<header class="masthead-rule mb-8">
		<p class="type-kicker mb-1.5">Posta — Tu cuenta</p>
		<h1 class="font-display text-display-lg">Creá tu cuenta</h1>
		<p class="mt-1 text-caption text-ink-600">Publicá como vecino, con tu nombre.</p>
	</header>

	{#if exito}
		<div role="status" class="flex flex-col items-center gap-2 py-8 text-center">
			<CircleCheck size={40} class="text-success" />
			<p class="font-display text-2xl">¡Cuenta creada!</p>
			<p class="text-body text-ink-600">Ahora entrá con tu usuario y contraseña…</p>
		</div>
	{:else}
		<form onsubmit={registrar} class="space-y-6" novalidate>
			<div class="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-0 md:divide-x md:divide-ink-300">
				<fieldset class="min-w-0 space-y-4 md:pr-8">
					<legend class="type-kicker mb-1">Cuenta</legend>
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
										class="field-control pr-10 placeholder:text-ink-600/50 focus:border-b-2 focus:border-b-brand {errores.password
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
						{#if password}
							<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
								{#each [1, 2, 3, 4] as nivel}
									<span
										class="h-1 flex-1 {nivel <= fortaleza
											? fortaleza <= 1
												? 'bg-danger'
												: fortaleza === 2
													? 'bg-warning'
													: 'bg-success'
											: 'bg-ink-200'}"
									></span>
								{/each}
								<span class="ml-1 text-caption text-ink-600">{etiquetaFuerza}</span>
							</div>
						{:else if !errores.password}
							<p class="mt-1 text-caption text-ink-600">Mínimo 8 caracteres.</p>
						{/if}
					</div>
					<Input
						label="Repetí la contraseña"
						type={mostrarPassword ? 'text' : 'password'}
						bind:value={confirm}
						required
						autocomplete="new-password"
						error={!coinciden || errores.confirm ? 'No coincide con la contraseña.' : ''}
						onblur={() => validarCampo('confirm')}
					/>
				</fieldset>

				<fieldset class="min-w-0 space-y-4 border-t border-ink-300 pt-6 md:border-t-0 md:pt-0 md:pl-8">
					<legend class="type-kicker mb-1">Persona</legend>
					<div>
						<Input label="Nombre" bind:value={firstName} placeholder="Ej.: Juan" required autocomplete="given-name" error={errores.firstName} onblur={() => validarCampo('firstName')} />
						{#if !errores.firstName}<p class="mt-1 text-caption text-ink-600">Tu nombre de pila.</p>{/if}
					</div>
					<Input label="Segundos nombres (opcional, coma-separados)" bind:value={middleNames} placeholder="Ej.: Carlos, Andrés" autocomplete="additional-name" />
					<div>
						<Input label="Apellidos (coma-separados)" bind:value={lastNames} placeholder="Ej.: Pérez, Gómez" required autocomplete="family-name" error={errores.lastNames} onblur={() => validarCampo('lastNames')} />
						{#if !errores.lastNames}<p class="mt-1 text-caption text-ink-600">Al menos uno, coma-separados si son varios.</p>{/if}
					</div>
				</fieldset>
			</div>

			{#if error}
				<p role="alert" class="flex items-start gap-2 border border-danger px-3 py-2 text-caption text-danger">
					<TriangleAlert size={15} class="mt-0.5 shrink-0" /> {error}
				</p>
			{/if}

			<Button
				variant="brand"
				size="md"
				type="submit"
				loading={cargando}
				disabled={cargando}
				class="min-h-[44px] w-full md:mx-auto md:max-w-xs"
				style="border-radius:0"
			>
				{cargando ? 'Creando…' : 'Crear cuenta'}
			</Button>
		</form>
		<p class="mt-6 text-center text-body">
			¿Ya tenés cuenta? <a href="/login" class="underline hover:text-brand">Iniciá sesión</a>
		</p>
		<p class="mt-2 text-center text-body"><a href="/" class="underline hover:text-brand">← Volver a la cartelera</a></p>
	{/if}
</main>
