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
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { activarAuthNav, swipeAuth } from '$lib/features/auth/auth-nav';
	import { vigilarCaps } from '$lib/features/auth/auth-caps';
	import { TriangleAlert, CircleCheck, Circle, UserPlus, ArrowBigUp, Mars, Venus, VenusAndMars } from '@lucide/svelte';
	import { onMount } from 'svelte';

	let username = $state('');
	let email = $state('');
	let password = $state('');
	let confirm = $state('');
	let firstName = $state('');
	let middleNames = $state('');
	let lastNames = $state('');
	let phone = $state('');
	let sex = $state('otro');
	let error = $state('');
	let cargando = $state(false);
	let exito = $state(false);
	let capsLock = $state(false);

	onMount(() => {
		const limpiarNav = activarAuthNav('/register');
		const limpiarCaps = vigilarCaps(
			(v) => (capsLock = v),
			() => capsLock
		);
		return () => {
			limpiarNav();
			limpiarCaps();
		};
	});

	/** Campo con foco: la ayuda bajo el header lo sigue. */
	let foco: 'username' | 'email' | 'password' | 'confirm' | 'firstName' | 'lastNames' | 'phone' | 'sex' | null =
		$state(null);

	/** Controles vivos por campo (formato, nunca existencia). */
	let okUsername = $derived(username.trim().length >= 3 && username.trim().length <= 30);
	let okEmail = $derived(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()));
	let okPassword = $derived(
		password.length >= 8 &&
			/[A-Z]/.test(password) &&
			/[a-z]/.test(password) &&
			/\d/.test(password) &&
			/[^A-Za-z0-9]/.test(password)
	);
	let okConfirm = $derived(!!confirm && confirm === password);
	let okFirst = $derived(!!firstName.trim());
	let okLast = $derived(comaALista(lastNames).length > 0);
	let okPhone = $derived(!phone.trim() || (/^[+\d()\- ]+$/.test(phone.trim()) && phone.trim().length >= 7 && phone.trim().length <= 20));

	/** Errores por campo (blur); el submit los completa todos. */
	let errores = $state({ username: '', email: '', password: '', confirm: '', firstName: '', lastNames: '', phone: '' });

	/** Fortaleza 0–5: cada regla cumplida suma; sin 8 caracteres no hay veredicto. */
	let fortaleza = $derived(
		(password.length >= 8 ? 1 : 0) +
			(/[A-Z]/.test(password) ? 1 : 0) +
			(/[a-z]/.test(password) ? 1 : 0) +
			(/\d/.test(password) ? 1 : 0) +
			(/[^A-Za-z0-9]/.test(password) ? 1 : 0)
	);
	let etiquetaFuerza = $derived(
		password.length < 8
			? ''
			: fortaleza <= 1
				? 'Muy débil'
				: fortaleza === 2
					? 'Débil'
					: fortaleza === 3
						? 'Decente'
						: fortaleza === 4
							? 'Fuerte'
							: 'Muy fuerte'
	);
	let colorFuerza = $derived(
		fortaleza <= 1
			? 'bg-danger'
			: fortaleza === 2
				? 'bg-warning'
				: fortaleza === 3
					? 'bg-caution'
					: fortaleza === 4
						? 'bg-success'
						: 'bg-success-deep'
	);
	let coinciden = $derived(!confirm || password === confirm);

	/** Al salir, solo limpia si el foco abandonó el formulario (evita parpadeo al tabular). */
	function desenfocar(): void {
		requestAnimationFrame(() => {
			if (!(document.activeElement instanceof HTMLInputElement) && !(document.activeElement instanceof HTMLSelectElement)) foco = null;
		});
	}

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
			case 'password': {
				const reglas =
					password.length >= 8 &&
					/[A-Z]/.test(password) &&
					/[a-z]/.test(password) &&
					/\d/.test(password) &&
					/[^A-Za-z0-9]/.test(password);
				errores.password =
					!password
						? 'La contraseña es obligatoria.'
						: !reglas
							? 'Pedí 8 con mayúscula, minúscula, dígito y especial.'
							: '';
				break;
			}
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
			case 'phone': {
				const v = phone.trim();
				errores.phone =
					v && !(/^[+\d()\- ]+$/.test(v) && v.length >= 7 && v.length <= 20)
						? 'De 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.'
						: '';
				break;
			}
		}
	}

	/** true si algún campo tiene error (tras validar todos). */
	function hayErrores(): boolean {
		for (const campo of ['username', 'email', 'password', 'confirm', 'firstName', 'lastNames', 'phone'] as const) {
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
				last_names: comaALista(lastNames),
				...(phone.trim() ? { phone: phone.trim() } : {}),
				sex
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

<main class="mx-auto w-full max-w-4xl px-4 py-8" use:swipeAuth={'/register'}>
	<p class="mb-4"><a href="/" class="text-caption underline hover:text-brand">← Volver a la cartelera</a></p>
	<header class="masthead-rule mb-8">
		<p class="type-kicker mb-1.5">Posta — Tu cuenta</p>
		<h1 class="flex items-center gap-3 font-display text-display-lg">
			<UserPlus size={30} class="shrink-0 text-brand" aria-hidden="true" />
			Creá tu cuenta
		</h1>
		<p class="mt-1 text-caption text-ink-600">Publicá como vecino, con tu nombre.</p>
	</header>

	{#if exito}
		<div role="status" class="flex flex-col items-center gap-2 py-8 text-center">
			<CircleCheck size={40} class="text-success" />
			<p class="font-display text-2xl">¡Cuenta creada!</p>
			<p class="text-body text-ink-600">Ahora entrá con tu usuario y contraseña…</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-8 md:grid-cols-[2fr_3fr] md:gap-8">
			<div>
				<p class="font-display text-display">El barrio te espera.</p>
				<p class="mt-2 max-w-sm text-body text-ink-600">
					Una cuenta para publicar, resolver y seguir tus postas.
				</p>
				<div class="mt-6 min-h-12 text-body" aria-live="polite">
					{#if foco === 'username'}
						<p class="flex items-center gap-2 {okUsername ? 'text-success' : 'text-ink-600'}">
							{#if okUsername}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							De 3 a 30 caracteres, sin espacios.
						</p>
					{:else if foco === 'email'}
						<p class="flex items-center gap-2 {okEmail ? 'text-success' : 'text-ink-600'}">
							{#if okEmail}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							Un email válido: te escribimos acá si hace falta verificar tu cuenta.
						</p>
					{:else if foco === 'password'}
						<ul class="space-y-1">
							{#each [['8 caracteres como mínimo', password.length >= 8], ['1 mayúscula', /[A-Z]/.test(password)], ['1 minúscula', /[a-z]/.test(password)], ['1 número', /\d/.test(password)], ['1 caracter especial', /[^A-Za-z0-9]/.test(password)]] as [texto, ok]}
								<li class="flex items-center gap-2 {ok ? 'text-success' : 'text-ink-600'}">
									{#if ok}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
									{texto}
								</li>
							{/each}
						</ul>
					{:else if foco === 'confirm'}
						<p class="flex items-center gap-2 {okConfirm ? 'text-success' : 'text-ink-600'}">
							{#if okConfirm}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							Igualita a la contraseña de arriba.
						</p>
					{:else if foco === 'firstName'}
						<p class="flex items-center gap-2 {okFirst ? 'text-success' : 'text-ink-600'}">
							{#if okFirst}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							Tu nombre de pila, como querés que se vea.
						</p>
					{:else if foco === 'lastNames'}
						<p class="flex items-center gap-2 {okLast ? 'text-success' : 'text-ink-600'}">
							{#if okLast}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							Al menos un apellido; coma-separados si son varios.
						</p>
					{:else if foco === 'phone'}
						<p class="flex items-center gap-2 {okPhone ? 'text-success' : 'text-ink-600'}">
							{#if okPhone}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
							Opcional: 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.
						</p>
					{:else if foco === 'sex'}
						<p class="flex items-center gap-2 text-ink-600">
							<Circle size={15} />
							Elegí cómo registrar tu sexo; por defecto queda Otro.
						</p>
					{/if}
				</div>
			</div>

			<form onsubmit={registrar} class="w-full space-y-4 md:border-l md:border-ink-300 md:pl-8" novalidate>
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:divide-x sm:divide-ink-300">
					<div class="min-w-0 space-y-4 sm:pr-6">
						<p class="border-b-2 border-ink-900 pb-1 type-kicker">Cuenta</p>
						<Input label="Usuario" bind:value={username} placeholder="Ej.: juanvecino" required autocomplete="username" error={errores.username} onfocus={() => (foco = 'username')} onblur={() => { validarCampo('username'); desenfocar(); }} />
						<Input label="Email" bind:value={email} type="email" placeholder="Ej.: juan@barrio.com" required autocomplete="email" error={errores.email} onfocus={() => (foco = 'email')} onblur={() => { validarCampo('email'); desenfocar(); }} />
						<Input label="Teléfono (opcional)" bind:value={phone} type="tel" placeholder="Ej.: +54 381 1234567" autocomplete="tel" error={errores.phone} onfocus={() => (foco = 'phone')} onblur={() => { validarCampo('phone'); desenfocar(); }} />
						<div>
							<PasswordField label="Contraseña" bind:value={password} required autocomplete="new-password" error={errores.password} onfocus={() => (foco = 'password')} onblur={() => { validarCampo('password'); desenfocar(); }}>
							{#snippet aviso()}
								{#if capsLock}
									<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
										<ArrowBigUp size={15} />
									</span>
								{/if}
							{/snippet}
						</PasswordField>
							{#if password.length >= 8}
								<div class="mt-1.5 flex items-center gap-1.5" aria-live="polite">
									{#each [1, 2, 3, 4, 5] as nivel}
										<span class="h-1 flex-1 {nivel <= fortaleza ? colorFuerza : 'bg-ink-200'}"></span>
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
							onblur={() => { validarCampo('confirm'); desenfocar(); }}
						/>
					</div>
					<div class="min-w-0 space-y-4 border-t border-ink-300 pt-4 sm:border-t-0 sm:pt-0 sm:pl-6">
						<p class="border-b-2 border-ink-900 pb-1 type-kicker">Persona</p>
						<Input label="Nombre" bind:value={firstName} placeholder="Ej.: Juan" required autocomplete="given-name" error={errores.firstName} onfocus={() => (foco = 'firstName')} onblur={() => { validarCampo('firstName'); desenfocar(); }} />
						<Input label="Segundos nombres (opcional)" bind:value={middleNames} placeholder="Ej.: Carlos, Andrés" autocomplete="additional-name" />
						<Input label="Apellidos" bind:value={lastNames} placeholder="Ej.: Pérez, Gómez" required autocomplete="family-name" error={errores.lastNames} onfocus={() => (foco = 'lastNames')} onblur={() => { validarCampo('lastNames'); desenfocar(); }} />
						<p class="text-caption text-ink-600">Nombres y apellidos aceptan varios, coma-separados.</p>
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
										class="flex cursor-pointer flex-col items-center gap-1 px-1 py-2.5 text-caption transition-colors {sex === v
											? 'bg-brand text-on-brand'
											: 'text-ink-600 hover:bg-ink-200 hover:text-ink-900'}"
									>
										<Icono size={18} />
										{etiqueta}
									</button>
								{/each}
							</div>
						</div>
					</div>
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
