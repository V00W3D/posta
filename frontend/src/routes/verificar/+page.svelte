<script lang="ts">
	/**
	 * @component VerifyPage
	 * @description Destino del botón «Verificar mi correo»: toma el token del
	 * enlace, confirma solo y muestra el resultado. No hay código que tipear.
	 *
	 * El token viaja en la query (`?t=…`) porque el correo tiene que poder abrir
	 * la app desde afuera; se consume en un solo uso y dura diez minutos.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { verifyApi } from '$lib/features/cuenta/api';
	import { avisarVerificado } from '$lib/nucleo/relevo';
	import { session, toast } from '$lib/stores.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import AuthLayout from '$lib/features/cuenta/AuthLayout.svelte';

	let estado = $state<'verificando' | 'ok' | 'pendiente' | 'vencido' | 'error'>('verificando');
	let detalle = $state('');

	/**
	 * Confirma el token del enlace. El mismo endpoint aplica el cambio si el
	 * token es de cambio de email.
	 * @param token Valor del enlace; vacío si se abrió la página sin token.
	 */
	const confirmar = async (token: string) => {
		if (!token) {
			// Se abrió la pantalla sin enlace (por ejemplo, recién registrado):
			// no es un error, falta abrir el correo.
			estado = 'pendiente';
			return;
		}
		// Esta pestaña confirma siempre, tenga Posta abierto en otro lado o no.
		// El token es de un solo uso: delegarlo a otra pestaña lo gastaba allá
		// y acá quedaba la ventana cerrándose sin nada verificado.
		try {
			const r = await verifyApi.confirmarEmail(token);
			estado = 'ok';
			detalle = r.verificado ? 'Tu email quedó confirmado.' : 'Listo.';
			toast.show('success', 'Email verificado');
			avisarVerificado();
			// La confirmación puede abrir sesión (si el correo se abrió en el
			// mismo navegador): se refresca antes de seguir.
			await session.refresh().catch(() => undefined);
			// Un instante para leer que salió bien; nadie quiere una pantalla de
			// éxito que desaparece antes de verse.
			setTimeout(() => void goto(session.isAuthenticated() ? '/inicio' : '/ingresar', { replaceState: true }), 1500);
		} catch (e) {
			const mensaje = e instanceof Error ? e.message : '';
			estado = /vencid|reusad|no vale/i.test(mensaje) ? 'vencido' : 'error';
			detalle = mensaje || 'No pudimos confirmar el email.';
		}
	};

	onMount(() => void confirmar(page.url.searchParams.get('t') ?? ''));
</script>

<svelte:head><title>Verificar email — Posta</title></svelte:head>

<AuthLayout
	titulo={estado === 'ok' ? 'Email confirmado' : estado === 'pendiente' ? 'Revisá tu correo' : 'Verificando tu email'}
	enlaceTexto="Ir a Posta"
	enlaceHref="/inicio"
>
	{#if estado === 'verificando'}
		<p class="text-center text-body text-ink-600" role="status">
			Un segundo, estamos confirmando tu email…
		</p>
	{:else if estado === 'pendiente'}
		<div class="text-center">
			<p class="text-body text-ink-600">
				Te mandamos un correo. Abrí el enlace y la cuenta queda confirmada.
			</p>
			<p class="mt-2 text-caption text-ink-600">Si no aparece en unos minutos, mirá en spam.</p>
			<Button variant="brand" class="mt-6 w-full" onclick={() => void goto('/inicio')}>Ir a Posta</Button>
		</div>
	{:else if estado === 'ok'}
		<div class="text-center">
			<p class="text-5xl text-success" aria-hidden="true"><Icon name="Check" tamano={24} /></p>
			<p class="mt-2 text-body text-ink-600">{detalle}</p>
			<Button variant="brand" class="mt-6 w-full" onclick={() => void goto('/inicio')}>Ir a Posta</Button>
		</div>
	{:else}
		<div class="text-center">
			<p class="font-display text-lg font-bold text-ink-900">
				{estado === 'vencido' ? 'El enlace ya no vale' : 'No pudimos confirmar el email'}
			</p>
			<p class="mt-2 text-body text-ink-600">{detalle}</p>
			<Button
				variant="brand"
				class="mt-6 w-full"
				onclick={() => void goto(session.isAuthenticated() ? '/ajustes/seguridad' : '/ingresar')}
			>
				{session.isAuthenticated() ? 'Pedir otro correo' : 'Entrar y pedir otro'}
			</Button>
		</div>
	{/if}
</AuthLayout>
