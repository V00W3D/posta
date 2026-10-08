<script lang="ts">
	/**
	 * @component RegisterPage
	 * @description Pantalla /register según UI-02: zonas AI (vacía) / AC (vacía) /
	 * AD ("¿Ya tenés cuenta?" + Ingresar) / CC (tarjeta ancha "CREÁ TU CUENTA") y
	 * BI (Ayuda) / BC (aviso del código). Valida al salir, enfoca el
	 * primer error al enviar, deshabilita solo mientras envía y ante
	 * un 409 sugiere @usuario_2. Éxito: toast y redirección a /verify.
	 */
	import { goto } from '$app/navigation';
	import { onDestroy } from 'svelte';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
		import Segmented from '$lib/design-system/primitives/Segmented.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { swipeAuth } from '$lib/features/auth/auth-nav';
	import { crearAuthPage } from '$lib/features/auth/auth-page.svelte';
	import {
		validateUsername,
		validateEmail,
		validatePassword,
		validatePhone,
		passwordChecks
	} from '$lib/utils/validation';
	import { comaALista, desenfocar } from '$lib/utils/forms';
	import {
		armarRegistro,
		describirErrorRegistro,
		fuerzaRegistro,
		sugerirUsuario
	} from '$lib/features/auth/register';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { focusFirst, validateOnBlur } from '$lib/design-system/field-validation';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let confirm = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let phone = $state('');
	let sex = $state('otro');
	let accountType = $state<'persona' | 'empresa'>('persona');
	let aceptaTerminos = $state(false);
	let mayor13 = $state(false);
	let error = $state('');
	let errorRed = $state(false);
	let loading = $state(false);
	let exito = $state(false);
	/** Sugerencia clicable ante un 409 de username (CU-UI-02-01). */
	let sugerencia = $state('');
	/** Id del goto diferido tras el éxito (se limpia en onDestroy). */
	let gotoId: ReturnType<typeof setTimeout> | null = null;

	/** Quien ya tiene sesión no se registra de nuevo: va al feed (igual que /login).
	 * Se exime el éxito recién creado: esos 1200ms pertenecen al goto a /verify. */
	$effect(() => {
		if (!exito && session.isReady() && session.isAuthenticated()) void goto('/feed');
	});
	onDestroy(() => {
		if (gotoId !== null) clearTimeout(gotoId);
	});

	/** Navegación auth + Bloq Mayús + shake (el banner queda acá). */
	const auth = crearAuthPage('/register');

	/** Al salir, solo limpia si el foco abandonó el formulario (evita parpadeo al tabular). */
	const alDesenfocar = (): void => {
		desenfocar(() => (foco = null));
	}

	/** Campo con foco: la ayuda bajo el header lo sigue. */
	let foco:
		| 'username'
		| 'email'
		| 'password'
		| 'confirm'
		| 'firstName'
		| 'lastNames'
		| 'phone'
		| 'sex'
		| null = $state(null);

	/** Disponibilidad del usuario al salir del campo (formato válido; la confirma el servidor). */
	let disponibilidad = $state('');

	/** Errores por campo (blur); el submit los completa todos. */
	let errores = $state({
		username: '',
		email: '',
		password: '',
		confirm: '',
		firstName: '',
		lastNames: '',
		phone: '',
		legales: ''
	});

	/** Fuerza 0–4 de UI-02: informa, nunca bloquea (los mínimos los pone el esquema). */
	let fuerza = $derived(fuerzaRegistro(password));
	let checks = $derived(passwordChecks(password));
	let coinciden = $derived(!confirm || password === confirm);

	// Propósito: valida un campo suelto para el blur, con las reglas del backend.
	const validarCampo = (campo: keyof typeof errores): void => {
		switch (campo) {
			case 'username':
				errores.username = validateUsername(username) ?? '';
				disponibilidad =
					!errores.username && username.trim()
						? `«@${username.trim()}» parece disponible; lo confirmamos al crear tu cuenta.`
						: '';
				break;
			case 'email':
				errores.email = validateEmail(email) ?? '';
				break;
			case 'password':
				errores.password = validatePassword(password) ?? '';
				break;
			case 'confirm':
				errores.confirm = confirm !== password ? 'No coincide con la contraseña.' : '';
				break;
			case 'firstName':
				errores.firstName = !firstName.trim() ? 'El nombre es obligatorio.' : '';
				break;
			case 'lastNames':
				errores.lastNames = comaALista(lastNames).length === 0 ? 'Al menos un apellido.' : '';
				break;
			case 'phone':
				errores.phone = validatePhone(phone) ?? '';
				break;
		}
	}

	/** Orden de tabulación = orden visual; el primero con error recibe el foco. */
	const ORDEN_CAMPOS = [
		'username',
		'email',
		'phone',
		'password',
		'confirm',
		'firstName',
		'lastNames'
	] as const;

	// Propósito: enfoca el primer campo con error (helper compartido DIS-08).
	const focusFirstError = (): void => {
		focusFirst(errores, ORDEN_CAMPOS);
	}

	/** true si algún campo tiene error (tras validar todos). */
	const hayErrores = (): boolean => {
		for (const campo of ORDEN_CAMPOS) validarCampo(campo);
		return Object.values(errores).some(Boolean);
	}

	// Propósito: valida al salir (helper compartido DIS-08) y avisa el desenfoque.
	// Si falla, el error del campo queda sin actualizar pero no se pierde el foco.
	const onFieldBlur = (field: keyof typeof errores): (() => void) => {
		const run = validateOnBlur(
			() => {
				validarCampo(field);
				return errores[field];
			},
			(m) => {
				errores[field] = m;
			}
		);
		return () => {
			run();
			alDesenfocar();
		};
	}

	// Propósito: valida, registra, muestra toast y manda a /verify sin guardar sesión.
	const registrar = async (event?: SubmitEvent) => {
		event?.preventDefault();
		if (loading) return;
		if (hayErrores()) {
			error = 'Revisá los campos marcados.';
			errorRed = false;
			auth.agitar();
			focusFirstError();
			return;
		}
		// LEG-01: sin las dos casillas no se envía (el backend igual da 400).
		if (!aceptaTerminos || !mayor13) {
			errores.legales = 'Aceptá los términos y declará que tenés 13 años o más.';
			error = errores.legales;
			errorRed = false;
			auth.agitar();
			focusFirstError();
			return;
		}
		errores.legales = '';
		loading = true;
		error = '';
		errorRed = false;
		try {
			await authApi.register(
				armarRegistro({
					username,
					email,
					password,
					firstName,
					middleNames,
					lastNames,
					phone,
					sex,
					accountType,
					aceptaTerminos,
					mayor13
				})
			);
			exito = true;
			toast.show('success', '¡Cuenta creada! Revisá tu email para verificarla.');
			// Propósito: /auth/register abre sesión con cookie pero el store
			// local sigue en null; sin revalidar, /verify ve "sin sesión"
			// y rebota a /login. Se hidrata antes de navegar.
			await session.refresh();
			if (gotoId !== null) clearTimeout(gotoId);
			// Proposito: /verify precarga el destino desde ?email=; sin esto el
			// usuario recien registrado debia reescribir su email para pedir el codigo.
			const targetVerify = `/verify?email=${encodeURIComponent(email.trim())}`;
			gotoId = setTimeout(() => goto(targetVerify), 1200);
		} catch (e) {
			// El formulario conserva lo escrito: solo se marcan errores, nunca se limpia.
			const r = describirErrorRegistro(e);
			let mensaje = r.mensaje;
			sugerencia = '';
			if (r.campo && r.campo in errores) {
				if (r.campo === 'username') {
					sugerencia = sugerirUsuario(username);
					mensaje = `${r.mensaje} Probá con @${sugerencia}.`;
				}
				errores[r.campo as keyof typeof errores] = mensaje;
			}
			error = mensaje;
			errorRed = r.campo === null;
			toast.show('error', mensaje);
			auth.agitar();
			focusFirstError();
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Registrate — Posta</title></svelte:head>

<AuthLayout
	titulo="CREÁ TU CUENTA"
	ancho="registro"
	pregunta="¿Ya tenés cuenta?"
	enlaceTexto="Ingresar"
	enlaceHref="/login"
	nota="Al registrarte recibirás un código para verificar tu email."
>
	<div use:swipeAuth={'/register'}>
		<p class="mt-1 text-body text-ink-600">Creá tu cuenta para participar.</p>

				{#if exito}
					<div role="status" class="flex flex-col items-center gap-2 py-8 text-center">
						<p class="font-display text-2xl">¡Cuenta creada!</p>
						<p class="text-body text-ink-600">Te llevamos a verificar tu email…</p>
					</div>
				{:else}
					<form
						onsubmit={registrar}
						class="mt-6 space-y-4"
						novalidate
						class:animate-shake={auth.getSacudir()}
					>
						{#if error && errorRed}
							<div role="alert">
								<ErrorBanner message={error} />
								<Button
									variant="danger"
									size="sm"
									type="button"
									class="mt-2 w-full"
									onclick={() => registrar()}
								>
									Reintentar
								</Button>
							</div>
						{:else if error}
							<ErrorBanner message={error} />
						{/if}

						<Field label="Usuario" error={errores.username} required ayuda={disponibilidad || 'De 3 a 30 caracteres, sin espacios.'}>
							{#snippet children(id)}
								<div class="flex items-stretch">
									<span
										class="flex items-center border border-r-0 border-ink-300 bg-sand px-3 text-body text-ink-600"
										aria-hidden="true">@</span
									>
									<input
										{id}
										bind:value={username}
										placeholder="maria"
										required
										autocomplete="username"
										data-campo="username"
										class="field-control min-h-[44px] flex-1 placeholder:text-ink-600/50 {errores.username
											? 'field-control-error'
											: ''}"
										onfocus={() => (foco = 'username')}
										onblur={onFieldBlur('username')}
									/>
								</div>
							{/snippet}
						</Field>

						{#if sugerencia}
							<p class="text-body">
								Ese name de usuario ya está ocupado. Probá con
								<button
									type="button"
									class="font-semibold text-brand underline hover:text-brand-hover"
									onclick={() => {
										username = sugerencia;
										sugerencia = '';
										validarCampo('username');
									}}
								>
									@{sugerencia}
								</button>
							</p>
						{/if}

						<Input
							label="Email"
							bind:value={email}
							type="email"
							placeholder="maria@correo.com"
							required
							autocomplete="email"
							data-campo="email"
							error={errores.email}
							onfocus={() => (foco = 'email')}
							onblur={onFieldBlur('email')}
						/>

						<Field label="Teléfono (opcional)" error={errores.phone} ayuda="Con prefijo de país, ej. +54 381 1234567.">
							{#snippet children(id)}
								<div class="flex items-stretch">
									<span
										class="flex items-center border border-r-0 border-ink-300 bg-sand px-3 text-body text-ink-600"
										aria-hidden="true">+54</span
									>
									<input
										{id}
										bind:value={phone}
										type="tel"
										placeholder="381 1234567"
										autocomplete="tel"
										data-campo="phone"
										class="field-control min-h-[44px] flex-1 placeholder:text-ink-600/50 {errores.phone
											? 'field-control-error'
											: ''}"
										onfocus={() => (foco = 'phone')}
										onblur={onFieldBlur('phone')}
									/>
								</div>
							{/snippet}
						</Field>

						<div>
							<PasswordField
								label="Contraseña"
								bind:value={password}
								required
								autocomplete="new-password"
								data-campo="password"
								error={errores.password}
								onfocus={() => (foco = 'password')}
								onblur={onFieldBlur('password')}
							>
								{#snippet aviso()}
									{#if auth.getCapsLock()}
										<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
											<Icon name="ArrowBigUp" />
										</span>
									{/if}
								{/snippet}
							</PasswordField>
							{#if fuerza.nivel > 0}
								<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
									{#each [1, 2, 3, 4] as tramo}
										<span
											class="h-1.5 flex-1  {tramo <= fuerza.nivel
												? fuerza.nivel === 1
													? 'bg-danger'
													: fuerza.nivel === 2
														? 'bg-warning'
														: fuerza.nivel === 3
															? 'bg-caution'
															: 'bg-success'
												: 'bg-ink-200'}"
										></span>
									{/each}
									<span class="ml-1 text-caption text-ink-600">{fuerza.etiqueta}</span>
								</div>
							{/if}
							<p class="mt-1 text-caption text-ink-600">
								8+ con mayúscula, minúscula, número y símbolo. La barra informa, no bloquea.
							</p>
						</div>

						<PasswordField
							label="Repetí la contraseña"
							bind:value={confirm}
							required
							autocomplete="new-password"
							error={!coinciden || errores.confirm ? 'No coincide con la contraseña.' : ''}
							onfocus={() => (foco = 'confirm')}
							onblur={onFieldBlur('confirm')}
						/>

						<Input
							label="Nombre"
							bind:value={firstName}
							placeholder="María"
							required
							autocomplete="given-name"
							data-campo="firstName"
							error={errores.firstName}
							onfocus={() => (foco = 'firstName')}
							onblur={onFieldBlur('firstName')}
						/>
						<Input
							label="Segundos nombres (opcional)"
							bind:value={middleNames}
							placeholder="Elena"
							autocomplete="additional-name"
						/>
						<Input
							label="Apellidos"
							bind:value={lastNames}
							placeholder="Pérez"
							required
							autocomplete="family-name"
							data-campo="lastNames"
							error={errores.lastNames}
							onfocus={() => (foco = 'lastNames')}
							onblur={onFieldBlur('lastNames')}
						/>

						<fieldset>
							<legend class="mb-1.5 text-caption font-medium">Sexo</legend>
							<div class="flex gap-2">
								{#each [{ v: 'masculino', e: 'Masculino', i: 'Mars' }, { v: 'femenino', e: 'Femenino', i: 'Venus' }, { v: 'otro', e: 'Otro', i: 'VenusAndMars' }] as const as o}
									<button
										type="button"
										aria-pressed={sex === o.v}
										aria-label={o.e}
										title={o.e}
										onclick={() => (sex = o.v)}
										class="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 border px-2 text-body font-semibold {sex === o.v
											? 'border-ink-900 bg-ink-900 text-white'
											: 'border-field-border bg-field text-ink-900 hover:border-ink-900'}"
									>
										<Icon name={o.i} />
										<span class="sr-only">{o.e}</span>
									</button>
								{/each}
							</div>
						</fieldset>

						<fieldset>
							<legend class="mb-1.5 text-caption font-medium">Tipo de cuenta</legend>
							<Segmented
								bind:value={accountType}
								name="accountType"
								options={[
									{ value: 'persona', label: 'Personal' },
									{ value: 'empresa', label: 'Empresa' }
								]}
							/>
							<p class="mt-1 text-caption text-ink-600">
								{accountType === 'empresa'
									? 'Empresa o club: para negocios e instituciones, con datos de tienda.'
									: 'Personal: tu cuenta como persona.'}
							</p>
						</fieldset>

						<fieldset>
							<legend class="sr-only">Términos</legend>
							<label
								class="flex min-h-[44px] cursor-pointer items-start gap-2 text-body"
								data-campo="legales"
								tabindex="-1"
							>
								<input type="checkbox" bind:checked={aceptaTerminos} class="mt-1" />
								<span>
									Acepto los <a href="/terminos.pdf" class="underline hover:text-brand">Términos</a>
									y la
									<a href="/privacidad.pdf" class="underline hover:text-brand"
										>Política de privacidad</a
									>.
								</span>
							</label>
							<label class="flex min-h-[44px] cursor-pointer items-start gap-2 text-body">
								<input type="checkbox" bind:checked={mayor13} class="mt-1" />
								<span>Declaro que tengo 13 años o más.</span>
							</label>
							{#if errores.legales}
								<p role="alert" class="text-body text-danger">{errores.legales}</p>
							{/if}
						</fieldset>

						<div class="mt-4">
							<Button
								variant="brand"
								size="md"
								type="submit"
								loading={loading}
								disabled={loading}
								class="min-h-[44px] w-full"
							>
								{loading ? 'Creando…' : 'Crear cuenta'}
							</Button>
						</div>
					</form>
				{/if}
	</div>
</AuthLayout>
