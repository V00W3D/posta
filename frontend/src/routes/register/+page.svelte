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
	import { onDestroy } from 'svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { swipeAuth } from '$lib/features/auth/auth-nav';
	import { AuthPage } from '$lib/features/auth/auth-page.svelte';
	import {
		validateUsername,
		validateEmail,
		validatePassword,
		validatePhone,
		passwordChecks
	} from '$lib/utils/validation';
	import { comaALista, desenfocar } from '$lib/utils/forms';
	import { armarRegistro, describirErrorRegistro } from '$lib/features/auth/register';
	import {
		CircleCheck,
		Circle,
		UserPlus,
		ArrowBigUp,
		Mars,
		Venus,
		VenusAndMars
	} from '@lucide/svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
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
	let cargando = $state(false);
	let exito = $state(false);
	/** Id del goto diferido tras el éxito (se limpia en onDestroy). */
	let gotoId: ReturnType<typeof setTimeout> | null = null;
	onDestroy(() => {
		if (gotoId !== null) clearTimeout(gotoId);
	});

	/** Navegación auth + Bloq Mayús + shake (el banner queda acá). */
	const auth = new AuthPage('/register');

	/** Al salir, solo limpia si el foco abandonó el formulario (evita parpadeo al tabular). */
	function alDesenfocar(): void {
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

	/** Controles vivos por campo (formato, nunca existencia). */
	let okUsername = $derived(validateUsername(username) === null);
	let okEmail = $derived(validateEmail(email) === null);
	let checks = $derived(passwordChecks(password));
	let okPassword = $derived(validatePassword(password) === null);
	let okConfirm = $derived(!!confirm && confirm === password);
	let okFirst = $derived(!!firstName.trim());
	let okLast = $derived(comaALista(lastNames).length > 0);
	let okPhone = $derived(validatePhone(phone) === null);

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

	/** Fortaleza 0–5: cada regla cumplida suma; sin 8 caracteres no hay veredicto. */
	let fortaleza = $derived(checks.score);
	let etiquetaFuerza = $derived(checks.etiqueta);
	let colorFuerza = $derived(checks.color);
	let coinciden = $derived(!confirm || password === confirm);

	// Propósito: valida un campo suelto para el blur, con las reglas del backend.
	function validarCampo(campo: keyof typeof errores): void {
		switch (campo) {
			case 'username':
				errores.username = validateUsername(username) ?? '';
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

	/** true si algún campo tiene error (tras validar todos). */
	function hayErrores(): boolean {
		for (const campo of [
			'username',
			'email',
			'password',
			'confirm',
			'firstName',
			'lastNames',
			'phone'
		] as const) {
			validarCampo(campo);
		}
		return Object.values(errores).some(Boolean);
	}

	// Propósito: valida, registra, muestra éxito y manda a /login sin guardar sesión.
	async function registrar(event: SubmitEvent) {
		event.preventDefault();
		if (hayErrores()) {
			error = 'Revisá los campos marcados.';
			auth.agitar();
			return;
		}
		// LEG-01: sin las dos casillas no se envía (el backend igual da 400).
		if (!aceptaTerminos || !mayor13) {
			errores.legales = 'Aceptá los términos y declará que tenés 13 años o más.';
			error = errores.legales;
			auth.agitar();
			return;
		}
		errores.legales = '';
		cargando = true;
		error = '';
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
			toast.show('success', '¡Cuenta creada! Ahora iniciá sesión.');
			if (gotoId !== null) clearTimeout(gotoId);
			gotoId = setTimeout(() => goto('/login'), 1200);
		} catch (e) {
			// El formulario conserva lo escrito: solo se marcan errores, nunca se limpia.
			const r = describirErrorRegistro(e);
			if (r.campo && r.campo in errores) errores[r.campo as keyof typeof errores] = r.mensaje;
			error = r.mensaje;
			toast.show('error', r.mensaje);
			auth.agitar();
			// Lleva el foco al campo que chocó (a11y: teclado y lector).
			if (r.campo) {
				requestAnimationFrame(() => {
					const el = document.querySelector<HTMLElement>(`[data-campo="${r.campo}"]`);
					el?.focus();
				});
			}
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Registrate — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-4xl px-4 py-8" use:swipeAuth={'/register'}>
	<AuthHeader
		titulo="Creá tu cuenta"
		bajada="Publicá con tu nombre, desde tu perfil."
		volverHref="/mapa"
		volverTexto="← Volver al mundo"
	>
		{#snippet icono()}
			<UserPlus size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	{#if exito}
		<div role="status" class="flex flex-col items-center gap-2 py-8 text-center">
			<CircleCheck size={24} strokeWidth={1.75} class="text-success" />
			<p class="font-display text-2xl">¡Cuenta creada!</p>
			<p class="text-body text-ink-600">Ahora entrá con tu usuario y contraseña…</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-8 md:grid-cols-[2fr_3fr] md:gap-8">
			<div>
				<p class="font-display text-display">Tu gente te espera.</p>
				<p class="mt-2 max-w-sm text-body text-ink-600">
					Una cuenta para publicar, resolver y seguir tus postas.
				</p>
				<div class="mt-6 min-h-12 text-body" aria-live="polite">
					{#if foco === 'username'}
						<p class="flex items-center gap-2 {okUsername ? 'text-success' : 'text-ink-600'}">
							{#if okUsername}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							De 3 a 30 caracteres, sin espacios.
						</p>
					{:else if foco === 'email'}
						<p class="flex items-center gap-2 {okEmail ? 'text-success' : 'text-ink-600'}">
							{#if okEmail}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							Un email válido: te escribimos acá si hace falta verificar tu cuenta.
						</p>
					{:else if foco === 'password'}
						<ul class="space-y-1">
							{#each [['8 caracteres como mínimo', checks.len], ['1 mayúscula', checks.may], ['1 minúscula', checks.min], ['1 número', checks.dig], ['1 caracter especial', checks.esp]] as [texto, ok]}
								<li class="flex items-center gap-2 {ok ? 'text-success' : 'text-ink-600'}">
									{#if ok}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
									{texto}
								</li>
							{/each}
						</ul>
					{:else if foco === 'confirm'}
						<p class="flex items-center gap-2 {okConfirm ? 'text-success' : 'text-ink-600'}">
							{#if okConfirm}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							Igualita a la contraseña de arriba.
						</p>
					{:else if foco === 'firstName'}
						<p class="flex items-center gap-2 {okFirst ? 'text-success' : 'text-ink-600'}">
							{#if okFirst}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							Tu nombre de pila, como querés que se vea.
						</p>
					{:else if foco === 'lastNames'}
						<p class="flex items-center gap-2 {okLast ? 'text-success' : 'text-ink-600'}">
							{#if okLast}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							Al menos un apellido; coma-separados si son varios.
						</p>
					{:else if foco === 'phone'}
						<p class="flex items-center gap-2 {okPhone ? 'text-success' : 'text-ink-600'}">
							{#if okPhone}<CircleCheck size={16} strokeWidth={1.75} />{:else}<Circle size={16} strokeWidth={1.75} />{/if}
							Opcional: 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.
						</p>
					{:else if foco === 'sex'}
						<p class="flex items-center gap-2 text-ink-600">
							<Circle size={16} strokeWidth={1.75} />
							Elegí cómo registrar tu sexo; por defecto queda Otro.
						</p>
					{/if}
				</div>
			</div>

			<form
				onsubmit={registrar}
				class="w-full space-y-4 md:border-l md:border-ink-300 md:pl-8"
				novalidate
				class:animate-shake={auth.sacudir}
			>
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:divide-x sm:divide-ink-300">
					<div class="min-w-0 space-y-4 sm:pr-6">
						<p class="type-kicker border-b-2 border-ink-900 pb-1">Cuenta</p>
						<Input
							label="Usuario"
							bind:value={username}
							placeholder="Ej.: juan_perez"
							required
							autocomplete="username"
							data-campo="username"
							error={errores.username}
							onfocus={() => (foco = 'username')}
							onblur={() => {
								validarCampo('username');
								alDesenfocar();
							}}
						/>
						<Input
							label="Email"
							bind:value={email}
							type="email"
							placeholder="Ej.: juan@posta.com"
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
						<Input
							label="Teléfono (opcional)"
							bind:value={phone}
							type="tel"
							placeholder="Ej.: +54 381 1234567"
							autocomplete="tel"
							data-campo="phone"
							error={errores.phone}
							onfocus={() => (foco = 'phone')}
							onblur={() => {
								validarCampo('phone');
								alDesenfocar();
							}}
						/>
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
									{#if auth.capsLock}
										<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
											<ArrowBigUp size={16} strokeWidth={1.75} />
										</span>
									{/if}
								{/snippet}
							</PasswordField>
							{#if password.length >= 8}
								<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
									{#each [1, 2, 3, 4, 5] as nivel}
										<span class="h-1 flex-1 {nivel <= fortaleza ? colorFuerza : 'bg-ink-200'}"
										></span>
									{/each}
									<span class="ml-1 text-caption text-ink-600">{etiquetaFuerza}</span>
								</div>
							{/if}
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
					</div>
					<div class="min-w-0 space-y-4 border-t border-ink-300 pt-4 sm:border-t-0 sm:pt-0 sm:pl-6">
						<p class="type-kicker border-b-2 border-ink-900 pb-1">Persona</p>
						<Input
							label="Nombre"
							bind:value={firstName}
							placeholder="Ej.: Juan"
							required
							autocomplete="given-name"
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
							placeholder="Ej.: Carlos, Andrés"
							autocomplete="additional-name"
						/>
						<Input
							label="Apellidos"
							bind:value={lastNames}
							placeholder="Ej.: Pérez, Gómez"
							required
							autocomplete="family-name"
							error={errores.lastNames}
							onfocus={() => (foco = 'lastNames')}
							onblur={() => {
								validarCampo('lastNames');
								alDesenfocar();
							}}
						/>
						<p class="text-caption text-ink-600">
							Nombres y apellidos aceptan varios, coma-separados.
						</p>
						<div role="radiogroup" aria-label="Sexo">
							<p class="mb-1.5 text-caption font-medium">Sexo</p>
							<div class="grid grid-cols-3 border border-ink-300" role="presentation">
								{#each [{ v: 'masculino', etiqueta: 'Masc.', Icono: Mars }, { v: 'femenino', etiqueta: 'Fem.', Icono: Venus }, { v: 'otro', etiqueta: 'Otro', Icono: VenusAndMars }] as { v, etiqueta, Icono }}
									<button
										type="button"
										role="radio"
										aria-checked={sex === v}
										onclick={() => {
											sex = v;
											foco = 'sex';
										}}
										class="flex cursor-pointer flex-col items-center gap-1 px-1 py-2.5 text-caption transition-colors {sex ===
										v
											? 'bg-brand text-on-brand'
											: 'text-ink-600 hover:bg-ink-200 hover:text-ink-900'}"
									>
										<Icono size={16} strokeWidth={1.75} />
										{etiqueta}
									</button>
								{/each}
							</div>
						</div>
						<div role="radiogroup" aria-label="Tipo de cuenta">
							<p class="mb-1.5 text-caption font-medium">Tipo de cuenta</p>
							<div class="grid grid-cols-2 border border-ink-300" role="presentation">
								{#each [{ v: 'persona', etiqueta: 'Persona' }, { v: 'empresa', etiqueta: 'Empresa' }] as { v, etiqueta }}
									<button
										type="button"
										role="radio"
										aria-checked={tipoCuenta === v}
										onclick={() => {
											tipoCuenta = v as 'persona' | 'empresa';
										}}
										class="flex cursor-pointer flex-col items-center gap-1 px-1 py-2.5 text-caption transition-colors {tipoCuenta ===
										v
											? 'bg-brand text-on-brand'
											: 'text-ink-600 hover:bg-ink-200 hover:text-ink-900'}"
									>
										{etiqueta}
									</button>
								{/each}
							</div>
							<p class="mt-1.5 text-caption text-ink-600">
								Empresa es para negocios, clubes e instituciones.
							</p>
						</div>
					</div>
				</div>

				{#if error}
					<ErrorBanner message={error} />
				{/if}

				<fieldset class="space-y-2 border-t border-ink-300 pt-4">
					<legend class="type-kicker pb-1">Legales</legend>
					<label class="flex min-h-[44px] cursor-pointer items-start gap-2 text-body">
						<input type="checkbox" bind:checked={aceptaTerminos} class="mt-1" />
						<span>
							Acepto los <a href="/terminos" class="underline hover:text-brand">Términos de uso</a>,
							la <a href="/privacidad" class="underline hover:text-brand">Política de privacidad</a>
							y las <a href="/normas" class="underline hover:text-brand">Normas de la comunidad</a>.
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

				<p class="text-center text-body">
					¿Ya tenés cuenta? <a href="/login" class="underline hover:text-brand">Iniciá sesión</a>
				</p>
			</form>
		</div>
	{/if}
</main>
