<script lang="ts">
	/**
	 * @component RegisterPage
	 * @description Pantalla /register según UI-02: zonas AI (logo) / AC (vacía) /
	 *              AD ("¿Ya tenés cuenta?" + Ingresar), CI (panel decorativo 40 %
	 *              con caja en obra) / CC (tarjeta 440 px "CREÁ TU CUENTA") y
	 *              BI (Ayuda) / BC (aviso del código). Valida al salir, enfoca el
	 *              primer error al enviar, deshabilita solo mientras envía y ante
	 *              un 409 sugiere @usuario_2. Éxito: toast y redirección a /verify.
	 */
	import { goto } from '$app/navigation';
	import { onDestroy } from 'svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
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
		carasVistaPrevia,
		describirErrorRegistro,
		fuerzaRegistro,
		inicialVistaPrevia,
		RETRASO_VISTA_PREVIA_MS,
		sugerirUsuario
	} from '$lib/features/auth/register';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let confirm = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let phone = $state('');
	let sex = $state('otro');
	let tipoCuenta = $state<'persona' | 'empresa'>('persona');
	let aceptaTerminos = $state(false);
	let mayor13 = $state(false);
	let error = $state('');
	let errorRed = $state(false);
	let cargando = $state(false);
	let exito = $state(false);
	/** Sugerencia clicable ante un 409 de username (CU-UI-02-01). */
	let sugerencia = $state('');
	/** Username con 150 ms de retraso para la vista previa (CU-UI-02-02). */
	let previoDeb = $state('');
	let previoId: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		const actual = username;
		const cuenta = tipoCuenta;
		void cuenta;
		if (previoId !== null) clearTimeout(previoId);
		previoId = setTimeout(() => (previoDeb = actual), RETRASO_VISTA_PREVIA_MS);
		return () => {
			if (previoId !== null) clearTimeout(previoId);
		};
	});
	/** Cubo en vivo con el mismo dibujo del mapa (tinta por tipo + inicial). */
	let previoInicial = $derived(inicialVistaPrevia(previoDeb));
	let previoCaras = $derived(carasVistaPrevia(tipoCuenta));
	/** Id del goto diferido tras el éxito (se limpia en onDestroy). */
	let gotoId: ReturnType<typeof setTimeout> | null = null;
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

	// Propósito: enfoca el primer campo con error (teclado y lector de pantalla).
	const enfocarPrimero = (): void => {
		requestAnimationFrame(() => {
			for (const campo of ORDEN_CAMPOS) {
				if (errores[campo as keyof typeof errores]) {
					document.querySelector<HTMLElement>(`[data-campo="${campo}"]`)?.focus();
					return;
				}
			}
			if (errores.legales)
				document.querySelector<HTMLElement>('[data-campo="legales"]')?.focus();
		});
	}

	/** true si algún campo tiene error (tras validar todos). */
	const hayErrores = (): boolean => {
		for (const campo of ORDEN_CAMPOS) validarCampo(campo);
		return Object.values(errores).some(Boolean);
	}

	// Propósito: valida, registra, muestra toast y manda a /verify sin guardar sesión.
	const registrar = async (event?: SubmitEvent) => {
		event?.preventDefault();
		if (cargando) return;
		if (hayErrores()) {
			error = 'Revisá los campos marcados.';
			errorRed = false;
			auth.agitar();
			enfocarPrimero();
			return;
		}
		// LEG-01: sin las dos casillas no se envía (el backend igual da 400).
		if (!aceptaTerminos || !mayor13) {
			errores.legales = 'Aceptá los términos y declará que tenés 13 años o más.';
			error = errores.legales;
			errorRed = false;
			auth.agitar();
			enfocarPrimero();
			return;
		}
		errores.legales = '';
		cargando = true;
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
					tipoCuenta,
					aceptaTerminos,
					mayor13
				})
			);
			exito = true;
			toast.show('success', '¡Cuenta creada! Revisá tu email para verificarla.');
			if (gotoId !== null) clearTimeout(gotoId);
			gotoId = setTimeout(() => goto('/verify'), 1200);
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
			enfocarPrimero();
		} finally {
			cargando = false;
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
	{#snippet vistaPrevia()}
		<div
			class="flex h-full min-h-105 flex-col items-center justify-center gap-3 border border-ink-300 bg-sand p-8 text-center"
		>
			<p class="text-caption text-ink-600">Vista previa</p>
			<svg width="200" height="170" viewBox="0 0 200 170" role="img" aria-label="Vista previa de tu cubo en el mapa">
				<polygon points="100,20 180,60 100,100 20,60" fill={previoCaras.tapa} stroke="currentColor" stroke-width="1.5" />
				<polygon points="20,60 100,100 100,150 20,110" fill={previoCaras.izquierda} />
				<polygon points="180,60 100,100 100,150 180,110" fill={previoCaras.derecha} />
				<text x="100" y="62" text-anchor="middle" dominant-baseline="middle" font-size="28" font-weight="700" fill="currentColor">{previoInicial}</text>
			</svg>
			<p class="text-body-lg font-semibold">@{previoDeb.trim().replace(/^@+/, '') || 'usuario'}</p>
			<p class="text-body text-ink-600">{firstName.trim() || 'Tu nombre'}</p>
		</div>
	{/snippet}
	<div use:swipeAuth={'/register'}>
		<p class="mt-1 text-body text-ink-600">Tu caja queda fija en el mapa.</p>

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
										onblur={() => {
											validarCampo('username');
											alDesenfocar();
										}}
									/>
								</div>
							{/snippet}
						</Field>

						{#if sugerencia}
							<p class="text-body">
								Ese nombre de usuario ya está ocupado. Probá con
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
							onblur={() => {
								validarCampo('email');
								alDesenfocar();
							}}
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
										onblur={() => {
											validarCampo('phone');
											alDesenfocar();
										}}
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
								onblur={() => {
									validarCampo('password');
									alDesenfocar();
								}}
							>
								{#snippet aviso()}
									{#if auth.getCapsLock()}
										<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
											<Icono nombre="ArrowBigUp" />
										</span>
									{/if}
								{/snippet}
							</PasswordField>
							{#if fuerza.nivel > 0}
								<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
									{#each [1, 2, 3, 4] as tramo}
										<span
											class="h-1.5 flex-1 rounded-full {tramo <= fuerza.nivel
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
							onblur={() => {
								validarCampo('confirm');
								alDesenfocar();
							}}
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
							onblur={() => {
								validarCampo('firstName');
								alDesenfocar();
							}}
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
							onblur={() => {
								validarCampo('lastNames');
								alDesenfocar();
							}}
						/>

						<div role="radiogroup" aria-label="Sexo">
							<p class="mb-1.5 text-caption font-medium">Sexo</p>
							<div class="grid grid-cols-3 border border-ink-300" role="presentation">
								{#each [{ v: 'masculino', etiqueta: 'Masc.' }, { v: 'femenino', etiqueta: 'Fem.' }, { v: 'otro', etiqueta: 'Otro' }] as { v, etiqueta }}
									<button
										type="button"
										role="radio"
										aria-checked={sex === v}
										onclick={() => {
											sex = v;
											foco = 'sex';
										}}
										class="min-h-[44px] cursor-pointer px-1 py-2.5 text-caption transition-colors {sex ===
										v
											? 'bg-brand text-on-brand'
											: 'text-ink-600 hover:bg-ink-200 hover:text-ink-900'}"
									>
										{etiqueta}
									</button>
								{/each}
							</div>
						</div>

						<div role="radiogroup" aria-label="Tipo de cuenta">
							<p class="mb-1.5 text-caption font-medium">Tipo de cuenta</p>
							<div class="grid grid-cols-2 gap-2" role="presentation">
								{#each [{ v: 'persona', titulo: 'Persona', ayuda: 'Para vos.' }, { v: 'empresa', titulo: 'Empresa o club', ayuda: 'Negocios e instituciones.' }] as { v, titulo, ayuda }}
									<button
										type="button"
										role="radio"
										aria-checked={tipoCuenta === v}
										onclick={() => {
											tipoCuenta = v as 'persona' | 'empresa';
										}}
										class="min-h-[44px] cursor-pointer border px-3 py-2.5 text-left transition-colors {tipoCuenta ===
										v
											? 'border-ink-900 bg-brand text-on-brand'
											: 'border-ink-300 text-ink-600 hover:border-ink-600'}"
									>
										<span class="block text-body font-semibold">{titulo}</span>
										<span class="block text-caption opacity-80">{ayuda}</span>
									</button>
								{/each}
							</div>
						</div>

						<fieldset>
							<legend class="sr-only">Términos</legend>
							<label
								class="flex min-h-[44px] cursor-pointer items-start gap-2 text-body"
								data-campo="legales"
								tabindex="-1"
							>
								<input type="checkbox" bind:checked={aceptaTerminos} class="mt-1" />
								<span>
									Acepto los <a href="/terminos" class="underline hover:text-brand">Términos</a>
									y la
									<a href="/privacidad" class="underline hover:text-brand"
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

						<div class="lg:static sticky bottom-0 -mx-6 bg-paper px-6 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8">
							<Button
								variant="brand"
								size="md"
								type="submit"
								loading={cargando}
								disabled={cargando}
								class="min-h-[44px] w-full"
							>
								{cargando ? 'Creando…' : 'Crear cuenta'}
							</Button>
						</div>
					</form>
				{/if}
	</div>
</AuthLayout>
