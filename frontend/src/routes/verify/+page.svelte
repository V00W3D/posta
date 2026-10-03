<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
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
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { esApiError } from '$lib/core/http';
	import { repartirPegado, codigoCompleto, formatoTiempo, focoTrasBackspace } from '$lib/features/auth/verify-codigo';
	import { enmascararEmail, enmascararTelefono, intentosDe } from './verificacion';
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';

	type Canal = 'email' | 'phone';

	let canal = $state<Canal>(page.url.searchParams.get('canal') === 'phone' ? 'phone' : 'email');
	let destino = $state(page.url.searchParams.get('email') ?? '');
	let digitos = $state<string[]>(['', '', '', '', '', '']);
	let pedido = $state(false);
	let estado = $state<'idle' | 'error' | 'vencido' | 'bloqueo' | 'exito'>('idle');
	let error = $state('');
	let intentos = $state<number | null>(null);
	let emailOk = $state(false);
	let telOk = $state(false);
	let cargandoPedir = $state(false);
	let cargandoConfirmar = $state(false);
	let cargandoSalir = $state(false);
	let cooldown = $state(0);
	let venceEn = $state(0);
	let bloqueoEn = $state(0);
	let vibrar = $state(false);
	let exitoTimer: ReturnType<typeof setTimeout> | null = null;
	let intervalo: ReturnType<typeof setInterval> | null = null;
	let celdas: HTMLInputElement[] = [];

	let codigo = $derived(digitos.join(''));
	let destinoMascara = $derived(
		!destino ? '' : canal === 'email' ? enmascararEmail(destino) : enmascararTelefono(destino)
	);
	let titulo = $derived(canal === 'email' ? 'REVISÁ TU EMAIL' : 'REVISÁ TU TELÉFONO');

	const cambiarCanal = (c: Canal) => {
		if (c === canal) return;
		canal = c;
		destino = '';
		digitos = ['', '', '', '', '', ''];
		pedido = false;
		estado = 'idle';
		error = '';
		intentos = null;
		cooldown = 0;
		venceEn = 0;
	}

	const marcarError = (msg: string, nIntentos: number | null = null) => {
		estado = 'error';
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

	onMount(() => {
		if (!session.getAutenticado()) {
			void goto('/login?redirect=/verify');
			return;
		}
		intervalo = setInterval(() => {
			if (cooldown > 0) cooldown -= 1;
			if (venceEn > 0) {
				venceEn -= 1;
				if (venceEn === 0 && pedido && estado === 'idle') {
					estado = 'vencido';
					error = 'Ese código venció. Pedí uno nuevo.';
				}
			}
			if (bloqueoEn > 0) {
				bloqueoEn -= 1;
				if (bloqueoEn === 0 && estado === 'bloqueo') {
					estado = 'idle';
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
		if (!destino.trim() || cooldown > 0 || cargandoPedir || estado === 'bloqueo') return;
		cargandoPedir = true;
		error = '';
		estado = 'idle';
		try {
			const r =
				canal === 'email'
					? await verifyApi.pedirEmail(destino.trim())
					: await verifyApi.pedirTelefono(destino.trim());
			pedido = true;
			digitos = ['', '', '', '', '', ''];
			cooldown = 60;
			venceEn = r.expires_in_secs;
			celdas[0]?.focus();
		} catch (err) {
			if (esApiError(err) && err.status === 429) {
				estado = 'bloqueo';
				bloqueoEn = 60;
				cooldown = 60;
				error = 'Demasiados intentos. Esperá e intentá de nuevo.';
			} else {
				marcarError(err instanceof Error ? err.message : caida('pedir el código, reintentá.'));
			}
		} finally {
			cargandoPedir = false;
		}
	}

	// Propósito: confirma los 6 dígitos; éxito muestra tilde y redirige en 1.5s.
	// Falla si: inválido/vencido/reusado (400 mismo mensaje), bloqueo (429).
	const confirmar = async () => {
		if (codigo.length !== 6 || cargandoConfirmar || estado === 'bloqueo' || estado === 'exito') {
			if (codigo.length !== 6) marcarError('El código mide 6 dígitos.');
			return;
		}
		cargandoConfirmar = true;
		try {
			const r =
				canal === 'email'
					? await verifyApi.confirmarEmail(codigo)
					: await verifyApi.confirmarTelefono(codigo);
			if (r.verified) {
				estado = 'exito';
				error = '';
				if (canal === 'email') emailOk = true;
				else telOk = true;
				toast.show('success', '¡Listo, tu cuenta está verificada!');
				exitoTimer = setTimeout(() => void goto('/feed'), 1500);
			}
		} catch (err) {
			if (esApiError(err) && err.status === 429) {
				estado = 'bloqueo';
				bloqueoEn = 60;
				error = 'Demasiados intentos. Esperá e intentá de nuevo.';
			} else {
				const msg = err instanceof Error ? err.message : 'Ese código no es válido.';
				const n = intentosDe(msg);
				if (/venci/i.test(msg)) {
					estado = 'vencido';
					error = 'Ese código venció. Pedí uno nuevo.';
				} else {
					marcarError(
						n !== null ? msg : `Ese código no es válido.${intentos !== null ? ` Te quedan ${intentos} intentos.` : ''}`,
						n
					);
				}
			}
		} finally {
			cargandoConfirmar = false;
		}
	}

	const alDigitar = (i: number, v: string) => {
		const d = v.replace(/\D/g, '').slice(-1);
		digitos[i] = d;
		if (estado === 'error') {
			estado = pedido ? 'idle' : estado;
			if (estado === 'idle') error = '';
		}
		if (d && i < 5) celdas[i + 1]?.focus();
		if (codigoCompleto(digitos)) void confirmar();
	}

	const alPegado = (e: ClipboardEvent) => {
		const r = repartirPegado(e.clipboardData?.getData('text') ?? '');
		if (r) {
			e.preventDefault();
			digitos = r;
			error = '';
			if (estado === 'error') estado = 'idle';
			celdas[5]?.focus();
			void confirmar();
		}
	}

	const alTecla = (i: number, e: KeyboardEvent) => {
		if (e.key !== 'Backspace') return;
		const destino = focoTrasBackspace(i, digitos);
		if (destino >= 0) celdas[destino]?.focus();
	}

	const salir = async () => {
		cargandoSalir = true;
		try {
			await authApi.logout();
		} catch {
			// Idempotente: igual se sale en el cliente.
		} finally {
			session.logout();
			cargandoSalir = false;
			void goto('/feed');
		}
	}
</script>

<svelte:head><title>Verificá tu cuenta — Posta</title></svelte:head>

<AuthLayout
	titulo={titulo}
	enlaceTexto="Volver al inicio"
	enlaceHref="/"
	nota="¿No te llegó? Revisá spam."
>
		<div class="flex gap-2" role="tablist" aria-label="Canal de verificación">
				<button
					role="tab"
					aria-selected={canal === 'email'}
					onclick={() => cambiarCanal('email')}
					class="border-b-2 px-2 py-1 text-body font-medium {canal === 'email'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-500'}"
				>
					Email {#if emailOk}<Icono nombre="Check" />{/if}
				</button>
				<button
					role="tab"
					aria-selected={canal === 'phone'}
					onclick={() => cambiarCanal('phone')}
					class="border-b-2 px-2 py-1 text-body font-medium {canal === 'phone'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-500'}"
				>
					Teléfono {#if telOk}<Icono nombre="Check" />{/if}
				</button>
			</div>

			{#if estado === 'exito'}
				<div class="py-6 text-center">
					<p aria-hidden="true" class="text-5xl text-success"><Icono nombre="Check" tamano={24} /></p>
					<h1 class="mt-2 font-display text-xl font-bold text-ink-900">
						¡Listo, tu cuenta está verificada!
					</h1>
					<Button variant="brand" size="sm" onclick={() => void goto('/feed')} class="mt-4"
						>Ir ahora</Button
					>
				</div>
			{:else}
				<h1 class="sr-only">{titulo}</h1>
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
							placeholder={canal === 'email' ? 'Ej.: juan@ejemplo.com' : 'Ej.: +5493811234567'}
							autocomplete={canal === 'email' ? 'email' : 'tel'}
							class="mt-1 w-full border border-ink-300 bg-paper px-3 py-2 text-body text-ink-900 focus:border-brand focus:outline-none"
						/>
					</label>
				</div>
				<button onclick={() => (pedido = false)} class="mt-1 text-caption text-brand underline">
					Cambiar el email
				</button>

				{#if pedido}
					<div
						class="mt-4 grid max-w-full grid-cols-6 gap-2 {vibrar ? 'verify-vibra' : ''}"
						role="group"
						aria-label="Código de 6 dígitos"
					>
						{#each digitos as d, i (i)}
							<input
								bind:this={celdas[i]}
								class="h-[60px] w-full min-w-0 border bg-paper text-center font-display text-xl font-bold text-ink-900 focus:border-brand focus:outline-none max-sm:h-[52px] {estado ===
									'error' || estado === 'vencido'
									? 'border-danger'
									: 'border-ink-300'}"
								inputmode="numeric"
								autocomplete="one-time-code"
								maxlength={1}
								aria-label={`Dígito ${i + 1} de 6`}
								value={d}
								oninput={(e) => alDigitar(i, (e.target as HTMLInputElement).value)}
								onpaste={alPegado}
								onkeydown={(e) => alTecla(i, e)}
							/>
						{/each}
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
							loading={cargandoConfirmar}
							disabled={cargandoConfirmar || estado === 'bloqueo'}>Verificar</Button
						>
						{#if cooldown > 0}
							<p class="text-caption text-ink-600" aria-live="polite">
								Podés reenviar en {formatoTiempo(cooldown)}
							</p>
						{:else}
							<button
								onclick={pedir}
								disabled={cargandoPedir || estado === 'bloqueo'}
								class="text-body text-brand underline disabled:text-ink-400"
							>
								{cargandoPedir ? 'Enviando…' : 'Reenviar código'}
							</button>
						{/if}
					</div>
				{:else}
					<Button
						variant="brand"
						onclick={pedir}
						loading={cargandoPedir}
						disabled={cargandoPedir}
						class="mt-4">Pedir código</Button
					>
				{/if}

				{#if estado === 'bloqueo'}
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
				<Button variant="ghost" size="sm" onclick={salir} loading={cargandoSalir}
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
