<script lang="ts">
	/**
	 * @component LoginPage
	 * @description Ingreso por zonas (UI-03): AI logo, AD crear cuenta, CC tarjeta
	 *              INGRESÁ de 400 px, BC consejo compartido. Estados 401/429/
	 *              suspendida/sin verificar y línea contextual de ?redirect=.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { swipeAuth } from '$lib/features/auth/auth-nav';
	import { AuthPage } from '$lib/features/auth/auth-page.svelte';
	import { destinoSeguro } from '$lib/features/auth/login';
	import {
		formatearCuentaRegresiva,
		formatearFechaSuspension,
		nombreDestino
	} from './login-ui';
	import { ApiError } from '$lib/core/http';
	import { LogIn, ArrowBigUp } from '@lucide/svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let cargando = $state(false);

	/** Estado visible del formulario: idle, credenciales (401), límite (429 con
	    cuenta regresiva), suspendida (403) o sin verificar (defensivo). */
	type EstadoLogin = 'idle' | 'credenciales' | 'limite' | 'suspendida' | 'sin_verificar';
	let estado = $state<EstadoLogin>('idle');
	let segundosRestantes = $state(0);
	let suspendidaHasta = $state<string | null>(null);
	let temporizador: ReturnType<typeof setInterval> | null = null;

	/** Navegación auth + Bloq Mayús + shake (banner y botón quedan acá). */
	const auth = new AuthPage('/login');

	const redirect = $derived(page.url.searchParams.get('redirect'));
	const destinoNombre = $derived(nombreDestino(redirect));

	/** Cuenta regresiva del 429: el backend manda Retry-After pero http.ts no lo
	    expone en ApiError, así que se cuenta desde 4 minutos (lo que dice el task). */
	function arrancarCuentaRegresiva(): void {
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
	function limpiarError(): void {
		auth.limpiarError((v) => (error = v));
		if (estado !== 'suspendida') estado = 'idle';
	}

	/** Quien ya tiene sesión no entra al form: vuelve al destino o a /mapa. */
	$effect(() => {
		if (session.listo && session.autenticado) {
			void goto(destinoSeguro(redirect));
		}
	});

	$effect(() => {
		return () => {
			if (temporizador !== null) clearInterval(temporizador);
		};
	});

	// Propósito: valida, abre la sesión por cookie, completa la identidad
	// con /auth/me y vuelve al destino interno (?redirect=) o a /mapa.
	// Falla con banner + shake y toast si el backend rechaza las credenciales.
	async function entrar(event: SubmitEvent) {
		event.preventDefault();
		if (!identidad.trim() || !password) {
			estado = 'credenciales';
			error = 'Completá tu identidad y tu contraseña.';
			return;
		}
		cargando = true;
		error = '';
		estado = 'idle';
		try {
			const r = await authApi.login(identidad.trim(), password, recordar);
			const me = await authApi.me();
			session.login({ id: r.user_id, username: me.username, tipo_cuenta: me.tipo_cuenta, rol: me.rol, email_verificado: me.email_verificado ?? false });
			// LEG-01: versión nueva sin aceptar → a /terminos a aceptar antes de seguir.
			if (!r.terminos_aceptados) {
				toast.show('error', 'Cambiaron los términos: aceptalos para seguir.');
				await goto(`/terminos?pendiente=1&redirect=${encodeURIComponent(destinoSeguro(redirect))}`);
				return;
			}
			toast.show('success', r.restaurada ? '¡Bienvenidx de vuelta! Tu cuenta se restauró.' : `Hola, ${r.username}`);
			await goto(destinoSeguro(redirect));
		} catch (e) {
			if (e instanceof ApiError && e.status === 429) {
				estado = 'limite';
				error = 'Demasiados intentos. Esperá 4 minutos e intentá de nuevo.';
				arrancarCuentaRegresiva();
			} else if (e instanceof ApiError && e.status === 403 && e.code === 'suspendida') {
				estado = 'suspendida';
				// http.ts solo expone code, no `hasta` ni `motivo` del envelope:
				// la fecha exacta llega como PENDIENTE (requiere tocar core/http).
				suspendidaHasta = null;
				error = 'Tu cuenta está suspendida.';
			} else if (e instanceof ApiError && e.code !== undefined && /verif/.test(e.code)) {
				estado = 'sin_verificar';
				error = 'Falta verificar tu email.';
			} else if (e instanceof ApiError && e.status === 0) {
				estado = 'credenciales';
				error = 'No se pudo conectar con el servidor, probá de nuevo.';
			} else {
				estado = 'credenciales';
				error = 'Usuario o contraseña incorrectos.';
			}
			toast.show('error', error);
			auth.agitar();
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Iniciá sesión — Posta</title></svelte:head>

<main
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[1fr_auto_1fr] md:grid-rows-[auto_1fr_auto] md:gap-0 md:px-8 md:py-8"
	use:swipeAuth={'/login'}
>
	<!-- AI: logotipo -->
	<div class="flex items-center md:[grid-area:1/1]">
		<a href="/" class="font-display text-display-lg text-brand" aria-label="Posta, inicio">posta·</a>
	</div>

	<!-- AC: vacía -->
	<div class="hidden md:block md:[grid-area:1/2]" aria-hidden="true"></div>

	<!-- AD: crear cuenta -->
	<p class="text-caption text-ink-600 max-md:-mt-2 md:[grid-area:1/3] md:justify-self-end md:self-center">
		¿No tenés cuenta?
		<a href="/register" class="font-bold text-brand underline hover:text-brand-hover">Crear cuenta</a>
	</p>

	<!-- CI: vacía -->
	<div class="hidden md:block md:[grid-area:2/1]" aria-hidden="true"></div>

	<!-- CC: tarjeta INGRESÁ de 400 px -->
	<section
		aria-label="Ingresá a tu cuenta"
		class="w-full md:w-[400px] md:[grid-area:2/2] md:justify-self-center md:self-center md:border md:border-ink-300 md:bg-white md:p-8 md:shadow-sm max-md:-mx-4 max-md:w-[calc(100%+2rem)] max-md:px-4"
	>
		<h1 class="flex items-center gap-2 font-display text-display">
			<LogIn size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
			INGRESÁ
		</h1>
		{#if destinoNombre !== null}
			<p class="mt-1 text-caption text-ink-600">Ingresá para continuar en <em>{destinoNombre}</em>.</p>
		{/if}

		{#if estado === 'suspendida'}
			<div role="alert" class="mt-4 border border-warning bg-warning-soft px-3 py-2 text-caption">
				<p class="font-bold">
					Tu cuenta está suspendida{#if suspendidaHasta !== null}
						hasta el {formatearFechaSuspension(suspendidaHasta)}{/if}.
				</p>
				<p class="mt-1"><a href="/normas" class="underline hover:text-brand">Cómo apelar</a></p>
			</div>
		{:else}
			<form onsubmit={entrar} class="mt-4 space-y-4" class:animate-shake={auth.sacudir}>
				<Input
					label="Usuario o email"
					bind:value={identidad}
					name="username"
					placeholder="Ej.: juan_perez"
					required
					autocomplete="username"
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
							{#if auth.capsLock}
								<span role="status" class="flex items-center gap-1 text-warning">
									<ArrowBigUp size={16} strokeWidth={1.75} aria-hidden="true" />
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

				<label class="flex cursor-pointer items-center gap-1.5 text-caption text-ink-600">
					<input type="checkbox" bind:checked={recordar} class="h-3.5 w-3.5 accent-(--color-brand)" />
					Recordarme en este dispositivo
				</label>

				{#if estado === 'credenciales' && error}
					<p role="alert" class="border border-danger bg-danger-soft px-3 py-2 text-caption text-danger">
						{error}
					</p>
				{:else if estado === 'limite'}
					<p role="alert" class="border border-warning bg-warning-soft px-3 py-2 text-caption">
						Demasiados intentos. Esperá {formatearCuentaRegresiva(segundosRestantes)} e intentá de nuevo.
					</p>
				{:else if estado === 'sin_verificar'}
					<p role="alert" class="border border-brand bg-brand-soft px-3 py-2 text-caption">
						Falta verificar tu email.
						<a href="/verify" class="font-bold underline hover:text-brand">Verificar ahora</a>
					</p>
				{/if}

				<Button
					variant="brand"
					size="md"
					type="submit"
					loading={cargando}
					disabled={cargando || (estado === 'limite' && segundosRestantes > 0)}
					class="min-h-[44px] w-full"
				>
					{cargando ? 'Entrando…' : 'Ingresar'}
				</Button>
			</form>
		{/if}
	</section>

	<!-- CD: vacía -->
	<div class="hidden md:block md:[grid-area:2/3]" aria-hidden="true"></div>

	<!-- BI: vacía -->
	<div class="hidden md:block md:[grid-area:3/1]" aria-hidden="true"></div>

	<!-- BC: consejo compartida -->
	<p class="text-center text-caption text-ink-600 md:[grid-area:3/2] md:pt-6">
		Si entrás desde una computadora compartida, no marques <em>Recordarme</em>.
	</p>

	<!-- BD: vacía -->
	<div class="hidden md:block md:[grid-area:3/3]" aria-hidden="true"></div>
</main>
