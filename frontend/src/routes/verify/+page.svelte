<script lang="ts">
	import { caida, invalidCodeWith, ERROR_VERIFY_INVALIDO, ERROR_VERIFY_LIMITE, ERROR_VERIFY_SEIS, ERROR_VERIFY_VENCIDO } from '$lib/voz/messages';
	/**
	 * @component VerifyPage
	 * @description Verificación en 2 pasos (UI-04): tarjeta 440px con 6 casillas,
	 *              countdown, reenvío con cooldown 60s, tabs Email/Teléfono con ✓,
	 *              estados incorrecto/vencido/bloqueo/éxito con redirect 1.5s.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { verifyApi } from '$lib/features/auth/api';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import CodeInput from '$lib/design-system/primitives/CodeInput.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { esApiError } from '$lib/core/http';
	import { formatoTiempo } from '$lib/features/auth/logic';
	import { maskEmail, maskPhone, intentosDe } from '$lib/features/auth/logic';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';

	type Canal = 'email' | 'phone';

	let canal = $state<Canal>(page.url.searchParams.get('canal') === 'phone' ? 'phone' : 'email');
	let destino = $state(page.url.searchParams.get('email') ?? '');
	let codigo = $state('');
	let pedido = $state(false);
	let status = $state<'idle' | 'error' | 'vencido' | 'bloqueo' | 'exito'>('idle');
	let error = $state('');
	let intentos = $state<number | null>(null);
	let emailOk = $state(false);
	let telOk = $state(false);
	let loadingPedir = $state(false);
	let loadingConfirmar = $state(false);
	let loadingSalir = $state(false);
	let cooldown = $state(0);
	let venceEn = $state(0);
	let bloqueoEn = $state(0);
	let vibrar = $state(false);
	let exitoTimer: ReturnType<typeof setTimeout> | null = null;
	let intervalo: ReturnType<typeof setInterval> | null = null;

	let destinoMascara = $derived(
		!destino ? '' : canal === 'email' ? maskEmail(destino) : maskPhone(destino)
	);
	let title = $derived(canal === 'email' ? 'Revisá tu email' : 'Revisá tu teléfono');

	const cambiarCanal = (c: Canal) => {
		if (c === canal) return;
		canal = c;
		destino = '';
		codigo = '';
		pedido = false;
		status = 'idle';
		error = '';
		intentos = null;
		cooldown = 0;
		venceEn = 0;
	}

	const marcarError = (msg: string, nIntentos: number | null = null) => {
		status = 'error';
		error = msg;
		if (nIntentos !== null) intentos = nIntentos;
		else if (intentos !== null && intentos > 0) intentos -= 1;
		vibrar = true;
		try {
			navigator.vibrate?.(200);
		} catch {
			// Sin vibración disponible: solo animación CSS.
		}
		setTimeout(() => (vibrar = false), 250);
	}

	// Propósito: esperar a session.refresh() del layout; el onMount directo
	// expulsaba a /login en recarga con sesión válida (misma carrera que
	// el resto de páginas protegidas).
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (!session.isAuthenticated()) void goto('/login?redirect=/verify');
		}
	});

	onMount(() => {
		intervalo = setInterval(() => {
			if (cooldown > 0) cooldown -= 1;
			if (venceEn > 0) {
				venceEn -= 1;
				if (venceEn === 0 && pedido && status === 'idle') {
					status = 'vencido';
					error = ERROR_VERIFY_VENCIDO;
				}
			}
			if (bloqueoEn > 0) {
				bloqueoEn -= 1;
				if (bloqueoEn === 0 && status === 'bloqueo') {
					status = 'idle';
					error = '';
				}
			}
		}, 1000);
	});

	onDestroy(() => {
		if (intervalo) clearInterval(intervalo);
		if (exitoTimer) clearTimeout(exitoTimer);
	});

	// Propósito: pide el código y arranca cooldown 60s + countdown de 15 min.
	// Falla si: sin dato o ya verificado (400), rate-limit (429 → bloqueo visible).
	const pedir = async () => {
		if (!destino.trim() || cooldown > 0 || loadingPedir || status === 'bloqueo') return;
		loadingPedir = true;
		error = '';
		status = 'idle';
		try {
			const r =
				canal === 'email'
					? await verifyApi.pedirEmail(destino.trim())
					: await verifyApi.pedirTelefono(destino.trim());
			pedido = true;
			codigo = '';
			cooldown = 60;
			venceEn = r.expires_in_secs;
		} catch (err) {
			if (esApiError(err) && err.status === 429) {
				status = 'bloqueo';
				bloqueoEn = 60;
				cooldown = 60;
				error = ERROR_VERIFY_LIMITE;
			} else {
				marcarError(err instanceof Error ? err.message : caida('pedir el código, reintentá.'));
			}
		} finally {
			loadingPedir = false;
		}
	}

	// Propósito: confirma los 6 dígitos; éxito muestra tilde y redirige en 1.5s.
	// Falla si: inválido/vencido/reusado (400 mismo mensaje), bloqueo (429).
	const confirmar = async () => {
		if (codigo.length !== 6 || loadingConfirmar || status === 'bloqueo' || status === 'exito') {
			if (codigo.length !== 6) marcarError(ERROR_VERIFY_SEIS);
			return;
		}
		loadingConfirmar = true;
		try {
			const r =
				canal === 'email'
					? await verifyApi.confirmarEmail(codigo)
					: await verifyApi.confirmarTelefono(codigo);
			if (r.verificado) {
				status = 'exito';
				error = '';
				if (canal === 'email') emailOk = true;
				else telOk = true;
				toast.show('success', '¡Listo, tu cuenta está verificada!');
				exitoTimer = setTimeout(() => void goto('/feed'), 1500);
			}
		} catch (err) {
			if (esApiError(err) && err.status === 429) {
				status = 'bloqueo';
				bloqueoEn = 60;
				error = ERROR_VERIFY_LIMITE;
			} else {
				const msg = err instanceof Error ? err.message : ERROR_VERIFY_INVALIDO;
				const n = intentosDe(msg);
				if (/venci/i.test(msg)) {
					status = 'vencido';
					error = ERROR_VERIFY_VENCIDO;
				} else {
					marcarError(
						n !== null ? msg : invalidCodeWith(intentos),
						n
					);
				}
			}
		} finally {
			loadingConfirmar = false;
		}
	}

	// Propósito: confirma solo el cambio al estado de error; CodeInput reparte el
	// pegado y avanza el foco. Auto-confirma al completar los 6 dígitos.
	$effect(() => {
		if (pedido && codigo.length === 6 && status === 'idle' && !loadingConfirmar) {
			void confirmar();
		}
	});

	const onTargetChange = () => {
		if (!pedido) return;
		pedido = false;
		codigo = '';
		status = 'idle';
		error = '';
		venceEn = 0;
	}

	const alEscribir = () => {
		if (status === 'error') {
			status = pedido ? 'idle' : status;
			if (status === 'idle') error = '';
		}
	}

	const salir = async () => {
		loadingSalir = true;
		try {
			await authApi.logout();
		} catch {
			// Idempotente: igual se sale en el cliente.
		} finally {
			session.logout();
			loadingSalir = false;
			void goto('/feed');
		}
	}
</script>

<svelte:head><title>Verificá tu cuenta — Posta</title></svelte:head>

<AuthLayout
	titulo={title}
	enlaceTexto="Volver al inicio"
	enlaceHref="/"
	nota="¿No te llegó? Revisá spam."
>
		<div class="flex gap-2" role="group" aria-label="Canal de verificación">
				<button
					type="button"
					aria-pressed={canal === 'email'}
					onclick={() => cambiarCanal('email')}
					class="border-b-2 px-2 py-1 text-body font-medium {canal === 'email'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-500'}"
				>
					Email {#if emailOk}<Icon name="Check" />{/if}
				</button>
				<button
					type="button"
					aria-pressed={canal === 'phone'}
					onclick={() => cambiarCanal('phone')}
					class="border-b-2 px-2 py-1 text-body font-medium {canal === 'phone'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-500'}"
				>
					Teléfono {#if telOk}<Icon name="Check" />{/if}
				</button>
			</div>

			{#if status === 'exito'}
				<div class="py-6 text-center">
					<p aria-hidden="true" class="text-5xl text-success"><Icon name="Check" tamano={24} /></p>
					<p class="mt-2 font-display text-xl font-bold text-ink-900">
						¡Listo, tu cuenta está verificada!
					</p>
					<Button variant="brand" size="sm" onclick={() => void goto('/feed')} class="mt-4"
						>Ir ahora</Button
					>
				</div>
			{:else}
				{#if pedido && destinoMascara}
					<p class="mt-1 text-body text-ink-700">
						Te enviamos un código de 6 dígitos a <strong>{destinoMascara}</strong>
					</p>
				{:else}
					<p class="mt-1 text-body text-ink-700">
						Escribí tu {canal === 'email' ? 'email' : 'teléfono'} y te mandamos un código de 6
						dígitos.
					</p>
				{/if}

				<div class="mt-4 flex gap-2">
					<label class="flex-1 text-caption text-ink-600">
						{canal === 'email' ? 'Email' : 'Teléfono'}
						<input
							bind:value={destino}
							oninput={onTargetChange}
							placeholder={canal === 'email' ? 'Ej.: juan@ejemplo.com' : 'Ej.: +5493811234567'}
							autocomplete={canal === 'email' ? 'email' : 'tel'}
							class="round-md mt-1 w-full border border-ink-300 bg-paper px-3 py-2 text-body text-ink-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
						/>
					</label>
				</div>
				<button type="button" onclick={() => (pedido = false)} class="mt-1 text-caption text-brand underline">
					Cambiar el {canal === 'email' ? 'email' : 'teléfono'}
				</button>

				{#if pedido}
					<div class={vibrar ? 'verify-vibra' : ''} oninput={alEscribir}>
						<CodeInput
							bind:value={codigo}
							digitos={6}
							label="Código de 6 dígitos"
							required
							error={status === 'error' || status === 'vencido' ? error : undefined}
						/>
					</div>
					{#if venceEn > 0}
						<p class="mt-2 text-caption text-ink-600" aria-live="polite">
							El código vence en {formatoTiempo(venceEn)}
						</p>
					{:else}
						<p class="mt-2 text-caption text-ink-600">El código venció, pedí uno nuevo.</p>
					{/if}
					<div class="mt-3 flex flex-col gap-2">
						<Button
							variant="brand"
							onclick={confirmar}
							loading={loadingConfirmar}
							disabled={loadingConfirmar || status === 'bloqueo'}>Verificar</Button
						>
						{#if cooldown > 0}
							<p class="text-caption text-ink-600" aria-live="polite">
								Podés reenviar en {formatoTiempo(cooldown)}
							</p>
						{:else}
							<button
								onclick={pedir}
								disabled={loadingPedir || status === 'bloqueo'}
								class="text-body text-brand underline disabled:text-ink-400"
							>
								{loadingPedir ? 'Enviando…' : 'Reenviar código'}
							</button>
						{/if}
					</div>
				{:else}
					<Button
						variant="brand"
						onclick={pedir}
						loading={loadingPedir}
						disabled={loadingPedir}
						class="mt-4">Pedir código</Button
					>
				{/if}

				{#if status === 'bloqueo'}
					<p role="alert" class="mt-3 border border-warning bg-warning-soft p-2 text-body">
						Demasiados intentos. Probá de nuevo en {formatoTiempo(bloqueoEn)}.
					</p>
				{:else if error}
					<p role="alert" class="mt-3 border border-danger bg-danger-soft p-2 text-body">
						{error}
					</p>
				{/if}
			{/if}
			<div class="mt-4">
				<Button variant="ghost" size="sm" onclick={salir} loading={loadingSalir}
					>Cerrar sesión</Button
				>
			</div>
</AuthLayout>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.verify-vibra {
			animation: verify-vibra 200ms linear;
		}
	}
	@keyframes verify-vibra {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-4px);
		}
		75% {
			transform: translateX(4px);
		}
	}
</style>
