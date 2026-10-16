<script lang="ts">
	import { caida, ERROR_LOGIN_CREDENCIALES, ERROR_LOGIN_IDENTIDAD_FALLA, ERROR_LOGIN_IDENTIDAD, ERROR_LOGIN_LIMITE, ERROR_LOGIN_UNVERIFIED, ERROR_LOGIN_SUSPENDED, ERROR_LOGIN_TERMS } from '$lib/voz/messages';
	/**
	 * @component LoginPage
	 * @description Ingreso por zonas (UI-03): AI logo, AD crear cuenta, CC tarjeta
	 *              INGRESÁ de 400 px, BC consejo compartido. Estados 401/429/
	 *              suspendida/sin verificar y línea contextual de ?redirect=.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { authApi, twoFactorApi, type LoginResult } from '$lib/features/auth/api';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Checkbox from '$lib/design-system/primitives/Checkbox.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { swipeAuth } from '$lib/features/auth/logic';
	import { crearAuthPage } from '$lib/features/auth/state.svelte';
	import { destinoSeguro } from '$lib/features/auth/logic';
	import {
		formatearCuentaRegresiva,
		formatearFechaSuspension,
		nameDestino
	} from '$lib/features/auth/logic';
	import { esApiError } from '$lib/core/http';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let loading = $state(false);

	/** Estado visible del formulario: idle, credenciales (401), identidad (el
	    login abrió sesión pero /me falló: NO son credenciales), límite (429 con
	    cuenta regresiva), suspendida (403) o sin verificar (defensivo). */
	type EstadoLogin = 'idle' | 'credenciales' | 'identidad' | 'limite' | 'suspendida' | 'sin_verificar';
	let status = $state<EstadoLogin>('idle');
	let segundosRestantes = $state(0);
	let suspendidaHasta = $state<string | null>(null);
	let temporizador: ReturnType<typeof setInterval> | null = null;
	/** 2FA-01: desafío pendiente cuando la clave es correcta pero falta el código. */
	let desafio = $state<string | null>(null);
	let code = $state('');

	/** Navegación auth + Bloq Mayús + shake (banner y botón quedan acá). */
	const auth = crearAuthPage('/login');

	const redirect = $derived(page.url.searchParams.get('redirect'));
	const destinoName = $derived(nameDestino(redirect));

	/** Cuenta regresiva del 429: el backend manda Retry-After pero http.ts no lo
	    expone en ApiError, así que se cuenta desde 4 minutos (lo que dice el task). */
	const arrancarCuentaRegresiva = (): void => {
		if (temporizador !== null) clearInterval(temporizador);
		segundosRestantes = 4 * 60;
		temporizador = setInterval(() => {
			segundosRestantes -= 1;
			if (segundosRestantes <= 0 && temporizador !== null) {
				clearInterval(temporizador);
				temporizador = null;
			}
		}, 1000);
	}

	/** El banner se va en cuanto volvés a tocar un campo. En login no hay
	    hints de formato: ayudar a adivinar credenciales es regalarle el
	    trabajo al atacante (los hints viven en /register). */
	const limpiarError = (): void => {
		auth.limpiarError((v) => (error = v));
		if (status !== 'suspendida') status = 'idle';
	}

	/** Quien ya tiene sesión no entra al form: vuelve al destino o a /feed. */
	$effect(() => {
		if (session.isReady() && session.isAuthenticated()) {
			void goto(destinoSeguro(redirect));
		}
	});

	$effect(() => {
		return () => {
			if (temporizador !== null) clearInterval(temporizador);
		};
	});

	/** Sesión ya abierta (directa o tras el código 2fa): identidad, legales y salida. */
	const afterSession = async (r: LoginResult): Promise<void> => {
		const me = await authApi.me();
		session.login({ id: me.user_id, username: me.username, tipo_cuenta: me.tipo_cuenta, rol: me.rol, email_verificado: me.email_verificado ?? false, terminos_aceptados: r.terminos_aceptados ?? me.terminos_aceptados });
		// LEG-01: versión nueva sin aceptar → a /terminos a aceptar antes de seguir.
		if (!(r.terminos_aceptados ?? me.terminos_aceptados)) {
			toast.show('error', ERROR_LOGIN_TERMS);
			await goto(`/terminos?pendiente=1&redirect=${encodeURIComponent(destinoSeguro(redirect))}`);
			return;
		}
		toast.show('success', r.restaurada ? '¡Bienvenido de vuelta! Tu cuenta se restauró.' : `Hola, ${r.username ?? me.username}`);
		await goto(destinoSeguro(redirect));
	}

	/**
	 * El login ya contestó 201 y abrió la sesión, pero `GET /me` falló: eso no
	 * es "usuario o contraseña incorrectos" (el catch genérico lo pintaba así y
	 * vaciaba la clave sin motivo). Se avisa aparte y sin tocar la contraseña:
	 * la cookie ya está puesta, recargar la página revalida la sesión.
	 */
	const falloIdentidad = (e: unknown): void => {
		status = 'identidad';
		error = esApiError(e) && e.status === 0 ? caida('cargar tu cuenta, revisá la conexión.') : ERROR_LOGIN_IDENTIDAD_FALLA;
		toast.show('error', error);
		auth.agitar();
	};

	/** 2FA-01: completa el login con desafío enviando el código TOTP. */
	const confirmCode = async (event: SubmitEvent) => {
		event.preventDefault();
		if (!desafio || !/^\d{6}$/.test(code.trim())) {
			error = 'Escribí el código de 6 dígitos de tu app autenticadora.';
			status = 'credenciales';
			return;
		}
		loading = true;
		error = '';
		try {
			const r = await twoFactorApi.challenge(desafio, code.trim(), recordar);
			desafio = null;
			try {
				await afterSession(r);
			} catch (e) {
				// La sesión ya está abierta: un fallo de /me no son credenciales.
				falloIdentidad(e);
			}
		} catch (e) {
			if (esApiError(e) && e.status === 429) {
				status = 'limite';
				error = ERROR_LOGIN_LIMITE;
				arrancarCuentaRegresiva();
			} else {
				desafio = null;
				status = 'credenciales';
				error = 'Código incorrecto o vencido. Ingresá de nuevo.';
			}
			toast.show('error', error);
			auth.agitar();
		} finally {
			loading = false;
		}
	}

	// Propósito: valida, abre la sesión por cookie, completa la identidad
	// con /auth/me y vuelve al destino interno (?redirect=) o a /feed.
	// Falla con banner + shake y toast si el backend rechaza las credenciales.
	const entrar = async (event: SubmitEvent) => {
		event.preventDefault();
		if (!identidad.trim() || !password) {
			status = 'credenciales';
			error = ERROR_LOGIN_IDENTIDAD;
			return;
		}
		loading = true;
		error = '';
		status = 'idle';
		try {
			const r = await authApi.login(identidad.trim(), password.trim(), recordar);
			if (r.desafio) {
				desafio = r.desafio;
				code = '';
				return;
			}
			try {
				await afterSession(r);
			} catch (e) {
				// La sesión ya está abierta: un fallo de /me no son credenciales.
				falloIdentidad(e);
			}
		} catch (e) {
			if (esApiError(e) && e.status === 429) {
				status = 'limite';
				error = ERROR_LOGIN_LIMITE;
				arrancarCuentaRegresiva();
			} else if (esApiError(e) && e.status === 403 && e.code === 'suspendida') {
				status = 'suspendida';
				// http.ts solo expone code, no `hasta` ni `motivo` del envelope:
				// la fecha exacta llega como PENDIENTE (requiere tocar core/http).
				suspendidaHasta = null;
				error = ERROR_LOGIN_SUSPENDED;
			} else if (esApiError(e) && e.code !== undefined && /verif/.test(e.code)) {
				status = 'sin_verificar';
				error = ERROR_LOGIN_UNVERIFIED;
			} else if (esApiError(e) && e.status === 0) {
				status = 'credenciales';
				error = caida('conectar con el servidor, probá de nuevo.');
			} else {
				// CU-UI-03-02: solo la contraseña se vacía y el foco vuelve a ella.
				// Orden: el focus dispara limpiarError (onfocus), así que el
				// error se asigna DESPUÉS o el toast/banner salen vacíos.
				password = '';
				document.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
				status = 'credenciales';
				error = ERROR_LOGIN_CREDENCIALES;
			}
			toast.show('error', error);
			auth.agitar();
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Iniciá sesión — Posta</title></svelte:head>

<AuthLayout
	titulo="Ingresá"
	pregunta="¿No tenés cuenta?"
	enlaceTexto="Crear cuenta"
	enlaceHref="/register"
	nota="Si entrás desde una computadora compartida, no marques Recordarme."
>
	<div use:swipeAuth={'/login'}>
		{#if destinoName !== null}
			<p class="mt-1 text-caption text-ink-600">Ingresá para continuar en <em>{destinoName}</em>.</p>
		{/if}

		{#if status === 'suspendida'}
			<div role="alert" class="round-lg mt-4 border border-warning bg-warning-soft px-3 py-2 text-caption">
				<p class="font-bold">
					Tu cuenta está suspendida{#if suspendidaHasta !== null}
						hasta el {formatearFechaSuspension(suspendidaHasta)}{/if}.
				</p>
				<p class="mt-1"><a href="/normas.pdf" class="underline hover:text-brand">Cómo apelar</a></p>
			</div>
		{:else if desafio !== null}
			<form onsubmit={confirmCode} class="mt-4 space-y-4" class:animate-shake={auth.getSacudir()}>
				<p class="text-caption text-ink-600">Tu cuenta pide segundo factor. Abrí tu app autenticadora y escribí el código de 6 dígitos.</p>
				<Input
					label="Código de verificación"
					bind:value={code}
					name="code"
					placeholder="123456"
					required
					autofocus
					autocomplete="one-time-code"
					inputmode="numeric"
					maxlength={6}
					onfocus={limpiarError}
				/>
				{#if status === 'credenciales' && error}
					<p role="alert" class="border border-danger bg-danger-soft px-3 py-2 text-caption text-danger">
						{error}
					</p>
				{/if}
				<Button variant="brand" size="md" type="submit" loading={loading} disabled={loading} class="min-h-[44px] w-full">
					{loading ? 'Verificando…' : 'Verificar'}
				</Button>
				<Button variant="ghost" size="md" type="button" onclick={() => { desafio = null; code = ''; }} class="min-h-[44px] w-full">
					Volver
				</Button>
			</form>
		{:else}
			<form onsubmit={entrar} class="mt-4 space-y-4" class:animate-shake={auth.getSacudir()}>
				<Input
					label="Usuario o email"
					bind:value={identidad}
					name="username"
					placeholder="Ej.: juan_perez"
					required
					autocomplete="username"
					autofocus
					onfocus={limpiarError}
				/>
				<div>
					<PasswordField
						label="Contraseña"
						bind:value={password}
						name="password"
						required
						autocomplete="current-password"
						onfocus={limpiarError}
					>
						{#snippet aviso()}
							{#if auth.getCapsLock()}
								<span role="status" class="flex items-center gap-1 text-warning">
									<Icon name="ArrowBigUp" />
									Tenés Bloq Mayús activado
								</span>
							{/if}
						{/snippet}
					</PasswordField>
					<p class="mt-1 text-right">
						<a href="/account-recovery" class="text-caption underline hover:text-brand"
							>¿Olvidaste tu contraseña?</a
						>
					</p>
				</div>

				<Checkbox inline bind:checked={recordar} label="Recordarme en este dispositivo" />

				{#if (status === 'credenciales' || status === 'identidad') && error}
					<p role="alert" class="border border-danger bg-danger-soft px-3 py-2 text-caption text-danger">
						{error}
					</p>
				{:else if status === 'limite'}
					<p role="alert" class="border border-warning bg-warning-soft px-3 py-2 text-caption">
						Demasiados intentos. Esperá {formatearCuentaRegresiva(segundosRestantes)} e intentá de nuevo.
					</p>
				{:else if status === 'sin_verificar'}
					<p role="alert" class="border border-brand bg-brand-soft px-3 py-2 text-caption">
						Falta verificar tu email.
						<a href="/verify" class="font-bold underline hover:text-brand">Verificar ahora</a>
					</p>
				{/if}

				<Button
					variant="brand"
					size="md"
					type="submit"
					loading={loading}
					disabled={loading || (status === 'limite' && segundosRestantes > 0)}
					class="min-h-[44px] w-full"
				>
					{loading ? 'Entrando…' : 'Ingresar'}
				</Button>
			</form>
		{/if}
	</div>
</AuthLayout>
