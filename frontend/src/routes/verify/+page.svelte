<script lang="ts">
	/**
	 * @component VerifyPage
	 * @description Verifica email y teléfono con código de 6 dígitos: pide el
	 *              código, lo confirma y muestra el estado verificado. Cada
	 *              canal tiene su sección con reenvío (cooldown 60s).
	 *              Exige sesión: anónimos van a /login.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { verifyApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import { ShieldCheck } from '@lucide/svelte';

	type Canal = 'email' | 'phone';

	interface EstadoCanal {
		destino: string;
		codigo: string;
		pedido: boolean;
		verificado: boolean;
		error: string;
		cargandoPedir: boolean;
		cargandoConfirmar: boolean;
		cooldown: number;
	}

	function canalVacio(): EstadoCanal {
		return {
			destino: '',
			codigo: '',
			pedido: false,
			verificado: false,
			error: '',
			cargandoPedir: false,
			cargandoConfirmar: false,
			cooldown: 0
		};
	}

	let email = $state<EstadoCanal>(canalVacio());
	let telefono = $state<EstadoCanal>(canalVacio());
	let intervalo: ReturnType<typeof setInterval> | null = null;

	function estado(canal: Canal): EstadoCanal {
		return canal === 'email' ? email : telefono;
	}

	onMount(() => {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para verificar tu cuenta');
			void goto('/login');
			return;
		}
		intervalo = setInterval(() => {
			if (email.cooldown > 0) email.cooldown -= 1;
			if (telefono.cooldown > 0) telefono.cooldown -= 1;
		}, 1000);
	});

	onDestroy(() => {
		if (intervalo) clearInterval(intervalo);
	});

	// Propósito: pide el código de 6 dígitos (request) y arranca el cooldown.
	async function pedir(canal: Canal) {
		const e = estado(canal);
		if (!e.destino.trim()) {
			e.error =
				canal === 'email'
					? 'Completá tu email.'
					: 'Completá tu teléfono con + (ej.: +5493811234567).';
			return;
		}
		if (e.cooldown > 0 || e.cargandoPedir) return;
		e.cargandoPedir = true;
		e.error = '';
		try {
			const r =
				canal === 'email'
					? await verifyApi.pedirEmail(e.destino.trim())
					: await verifyApi.pedirTelefono(e.destino.trim());
			e.pedido = true;
			e.cooldown = 60;
			toast.show('success', `Código enviado (vence en ${Math.round(r.expires_in_secs / 60)} min)`);
		} catch (err) {
			e.error = err instanceof Error ? err.message : 'No se pudo pedir el código, reintentá.';
		} finally {
			e.cargandoPedir = false;
		}
	}

	// Propósito: confirma el código y marca el canal como verificado.
	async function confirmar(canal: Canal) {
		const e = estado(canal);
		if (e.codigo.trim().length !== 6) {
			e.error = 'El código mide 6 dígitos.';
			return;
		}
		if (e.cargandoConfirmar) return;
		e.cargandoConfirmar = true;
		e.error = '';
		try {
			const r =
				canal === 'email'
					? await verifyApi.confirmarEmail(e.codigo.trim())
					: await verifyApi.confirmarTelefono(e.codigo.trim());
			if (r.verified) {
				e.verificado = true;
				toast.show('success', canal === 'email' ? 'Email verificado' : 'Teléfono verificado');
			}
		} catch (err) {
			e.error = err instanceof Error ? err.message : 'Código inválido, reintentá.';
		} finally {
			e.cargandoConfirmar = false;
		}
	}
</script>

<svelte:head><title>Verificá tu cuenta — Posta</title></svelte:head>

{#snippet seccion(canal: Canal, titulo: string, bajada: string)}
	{@const e = estado(canal)}
	<section class="border border-ink-200 bg-paper-raised p-5" aria-label={titulo}>
		<div class="mb-1 flex items-center gap-2">
			<h2 class="font-display text-lg font-semibold text-ink-900">{titulo}</h2>
			{#if e.verificado}
				<span class="bg-success px-1.5 py-0.5 text-caption font-medium text-on-brand"
					>verificado</span
				>
			{/if}
		</div>
		<p class="mb-4 text-caption text-ink-600">{bajada}</p>
		{#if e.verificado}
			<p class="text-body text-ink-700">
				Listo, tu {canal === 'email' ? 'email' : 'teléfono'} quedó verificado.
			</p>
		{:else}
			<div class="space-y-3">
				<div class="flex flex-col gap-2 sm:flex-row sm:items-end">
					<div class="flex-1">
						<Input
							label={canal === 'email' ? 'Email' : 'Teléfono'}
							bind:value={e.destino}
							placeholder={canal === 'email' ? 'Ej.: juan@ejemplo.com' : 'Ej.: +5493811234567'}
							autocomplete={canal === 'email' ? 'email' : 'tel'}
							onfocus={() => (e.error = '')}
						/>
					</div>
					<Button
						variant="secondary"
						size="sm"
						onclick={() => pedir(canal)}
						loading={e.cargandoPedir}
						disabled={e.cargandoPedir || e.cooldown > 0}
					>
						{e.cooldown > 0
							? `Reenviar en ${e.cooldown}s`
							: e.pedido
								? 'Reenviar código'
								: 'Pedir código'}
					</Button>
				</div>
				{#if e.pedido}
					<div class="flex flex-col gap-2 sm:flex-row sm:items-end">
						<div class="flex-1">
							<Input
								label="Código de 6 dígitos"
								bind:value={e.codigo}
								placeholder="Ej.: 123456"
								maxlength={6}
								inputmode="numeric"
								autocomplete="one-time-code"
								onfocus={() => (e.error = '')}
							/>
						</div>
						<Button
							variant="brand"
							size="sm"
							onclick={() => confirmar(canal)}
							loading={e.cargandoConfirmar}
							disabled={e.cargandoConfirmar}
						>
							Confirmar
						</Button>
					</div>
				{/if}
				{#if e.error}
					<ErrorBanner message={e.error} />
				{/if}
			</div>
		{/if}
	</section>
{/snippet}

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader
		titulo="Verificá tu cuenta"
		bajada="Te mandamos un código de 6 dígitos (va al log en desarrollo, no hay SMS ni mail real)."
		volverHref="/"
		volverTexto="← Volver a la cartelera"
	>
		{#snippet icono()}
			<ShieldCheck size={30} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	<div class="mt-6 flex flex-col gap-4">
		{@render seccion('email', 'Email', 'Pedí el código para tu email y confirmalo acá.')}
		{@render seccion('phone', 'Teléfono', 'Pedí el código para tu teléfono y confirmalo acá.')}
	</div>
</main>
