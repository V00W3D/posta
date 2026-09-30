<script lang="ts">
	/**
	 * @component VerifyPage
	 * @description Pantalla única de verificación por canal (email|phone):
	 *              6 celdas con pegado, countdown de vencimiento, reenvío
	 *              con cooldown, errores 429 y toast al verificar.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { verifyApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import { ShieldCheck } from '@lucide/svelte';
	import { repartirPegado, codigoCompleto, formatoTiempo } from '$lib/features/auth/verify-codigo';

	type Canal = 'email' | 'phone';

	let canal = $state<Canal>(page.url.searchParams.get('canal') === 'phone' ? 'phone' : 'email');
	let destino = $state('');
	let digitos = $state<string[]>(['', '', '', '', '', '']);
	let pedido = $state(false);
	let verificado = $state(false);
	let error = $state('');
	let cargandoPedir = $state(false);
	let cargandoConfirmar = $state(false);
	let cooldown = $state(0);
	let venceEn = $state(0);
	let intervalo: ReturnType<typeof setInterval> | null = null;
	let celdas: HTMLInputElement[] = [];

	let titulo = $derived(canal === 'email' ? 'Email' : 'Teléfono');
	let codigo = $derived(digitos.join(''));

	function cambiarCanal(c: Canal) {
		canal = c;
		destino = '';
		digitos = ['', '', '', '', '', ''];
		pedido = false;
		verificado = false;
		error = '';
		cooldown = 0;
		venceEn = 0;
	}

	onMount(() => {
		if (!session.autenticado) {
			void goto('/login?redirect=/verify');
			return;
		}
		intervalo = setInterval(() => {
			if (cooldown > 0) cooldown -= 1;
			if (venceEn > 0) venceEn -= 1;
		}, 1000);
	});

	onDestroy(() => {
		if (intervalo) clearInterval(intervalo);
	});

	// Propósito: pide el código (request 200) y arranca cooldown + countdown.
	// Falla si: sin dato o ya verificado (400), rate-limit (429 con Retry-After).
	async function pedir() {
		if (!destino.trim() || cooldown > 0 || cargandoPedir) return;
		cargandoPedir = true;
		error = '';
		try {
			const r =
				canal === 'email'
					? await verifyApi.pedirEmail(destino.trim())
					: await verifyApi.pedirTelefono(destino.trim());
			pedido = true;
			cooldown = 60;
			venceEn = r.expires_in_secs;
			toast.show('success', `Código enviado (vence en ${Math.round(r.expires_in_secs / 60)} min)`);
			celdas[0]?.focus();
		} catch (err) {
			error = err instanceof Error ? err.message : 'No se pudo pedir el código, reintentá.';
		} finally {
			cargandoPedir = false;
		}
	}

	// Propósito: confirma los 6 dígitos en un solo uso; al verificar, toast.
	// Falla si: código inválido/vencido/reusado (400 mismo mensaje), bloqueo (429).
	async function confirmar() {
		if (codigo.length !== 6 || cargandoConfirmar) {
			if (codigo.length !== 6) error = 'El código mide 6 dígitos.';
			return;
		}
		cargandoConfirmar = true;
		error = '';
		try {
			const r =
				canal === 'email'
					? await verifyApi.confirmarEmail(codigo)
					: await verifyApi.confirmarTelefono(codigo);
			if (r.verified) {
				verificado = true;
				toast.show('success', canal === 'email' ? 'Email verificado' : 'Teléfono verificado');
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Código inválido, reintentá.';
		} finally {
			cargandoConfirmar = false;
		}
	}

	function alDigitar(i: number, v: string) {
		const d = v.replace(/\D/g, '').slice(-1);
		digitos[i] = d;
		error = '';
		if (d && i < 5) celdas[i + 1]?.focus();
		if (codigoCompleto(digitos)) void confirmar();
	}

	function alPegado(e: ClipboardEvent) {
		const r = repartirPegado(e.clipboardData?.getData('text') ?? '');
		if (r) {
			e.preventDefault();
			digitos = r;
			error = '';
			celdas[5]?.focus();
			void confirmar();
		}
	}

	function alTecla(i: number, e: KeyboardEvent) {
		if (e.key === 'Backspace' && !digitos[i] && i > 0) celdas[i - 1]?.focus();
	}

</script>

<svelte:head><title>Verificá tu cuenta — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader
		titulo="Verificá tu cuenta"
		bajada="Te mandamos un código de 6 dígitos (va al log en desarrollo, no hay SMS ni mail real)."
		volverHref="/"
		volverTexto="← Volver al mundo"
	>
		{#snippet icono()}
			<ShieldCheck size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	<div class="mt-6 flex gap-2" role="tablist" aria-label="Canal de verificación">
		<Button variant={canal === 'email' ? 'brand' : 'secondary'} size="sm" onclick={() => cambiarCanal('email')}
			>Email</Button
		>
		<Button variant={canal === 'phone' ? 'brand' : 'secondary'} size="sm" onclick={() => cambiarCanal('phone')}
			>Teléfono</Button
		>
	</div>

	<section class="mt-4 border border-ink-200 bg-paper-raised p-5" aria-label={`Verificar ${titulo}`}>
		<h2 class="font-display text-lg font-semibold text-ink-900">{titulo}</h2>
		{#if verificado}
			<p class="mt-2 text-body text-ink-700">
				Listo, tu {canal === 'email' ? 'email' : 'teléfono'} quedó verificado.
				<span class="bg-success px-1.5 py-0.5 text-caption font-medium text-on-brand">verificado</span>
			</p>
		{:else}
			<div class="mt-3 space-y-3">
				<div class="flex flex-col gap-2 sm:flex-row sm:items-end">
					<div class="flex-1">
						<Input
							label={canal === 'email' ? 'Email' : 'Teléfono'}
							bind:value={destino}
							placeholder={canal === 'email' ? 'Ej.: juan@ejemplo.com' : 'Ej.: +5493811234567'}
							autocomplete={canal === 'email' ? 'email' : 'tel'}
							onfocus={() => (error = '')}
						/>
					</div>
					<Button
						variant="secondary"
						size="sm"
						onclick={pedir}
						loading={cargandoPedir}
						disabled={cargandoPedir || cooldown > 0}
					>
						{cooldown > 0 ? `Reenviar en ${cooldown}s` : pedido ? 'Reenviar código' : 'Pedir código'}
					</Button>
				</div>
				{#if pedido}
					{#if venceEn > 0}
						<p class="text-caption text-ink-600" aria-live="polite">El código vence en {formatoTiempo(venceEn)}</p>
					{:else}
						<p class="text-caption text-ink-600">El código venció, pedí uno nuevo.</p>
					{/if}
					<div class="flex gap-2" role="group" aria-label="Código de 6 dígitos">
						{#each digitos as d, i (i)}
							<input
								bind:this={celdas[i]}
								class="h-12 w-11 border border-ink-300 bg-paper text-center font-display text-xl font-bold text-ink-900 focus:border-brand focus:outline-none"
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
					<Button variant="brand" size="sm" onclick={confirmar} loading={cargandoConfirmar} disabled={cargandoConfirmar}>
						Confirmar
					</Button>
				{/if}
				{#if error}
					<ErrorBanner message={error} />
				{/if}
			</div>
		{/if}
	</section>
</main>
