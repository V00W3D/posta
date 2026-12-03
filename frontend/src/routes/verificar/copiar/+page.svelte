<script lang="ts">
	/**
	 * @component CopiarCodigo
	 * @description Página que abre el botón «Copiar código» del correo: toma el
	 * código del fragmento de la URL y lo deja en el portapapeles.
	 *
	 * El código viaja en el fragmento (`#c=123456`) y no en la query: el
	 * fragmento no se manda al servidor, así que no queda en los logs.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';

	let codigo = $state('');
	let copiado = $state(false);

	/**
	 * Copia el código al portapapeles: API moderna y, si la niega, el truco del
	 * textarea. Entre las dos cubren escritorio y móvil.
	 * @returns True si el texto quedó en el portapapeles.
	 */
	const copiar = async (): Promise<boolean> => {
		if (!codigo) return false;
		try {
			await navigator.clipboard.writeText(codigo);
			return true;
		} catch {
			// Sin permiso o sin contexto seguro: se prueba el método clásico.
		}
		try {
			const area = document.createElement('textarea');
			area.value = codigo;
			area.setAttribute('readonly', '');
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.appendChild(area);
			area.select();
			const ok = document.execCommand('copy');
			document.body.removeChild(area);
			return ok;
		} catch {
			return false;
		}
	};

	/** Lee el código del fragmento y trata de copiarlo sin esperar un toque. */
	const arrancar = async () => {
		const dato = new URLSearchParams(location.hash.slice(1)).get('c') ?? '';
		codigo = dato.replace(/\D/g, '').slice(0, 6);
		if (codigo.length === 6) copiado = await copiar();
	};

	/** Copia a pedido del usuario y avisa el resultado. */
	const alCopiar = async () => {
		copiado = await copiar();
		if (copiado) toast.show('success', 'Código copiado');
		else toast.show('error', 'El navegador no dejó copiar: seleccioná el código a mano');
	};

	onMount(() => void arrancar());
</script>

<svelte:head><title>Copiar código — Posta</title></svelte:head>

<main class="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-12">
	<div class="round-lg border border-ink-200 bg-paper-raised p-6">
		<h1 class="font-display text-xl font-bold text-ink-900">Tu código de verificación</h1>
		{#if codigo.length === 6}
			<p class="mt-2 text-body text-ink-600">
				{#if copiado}
					Ya está en el portapapeles: pegalo en la pantalla de verificación.
				{:else}
					Copiá el código y pegalo en la pantalla de verificación.
				{/if}
			</p>
			<p class="mt-4 select-all text-center font-mono text-3xl font-bold tracking-[0.35em] text-ink-900">
				{codigo}
			</p>
			<div class="mt-4 flex flex-wrap gap-2">
				<Button variant="brand" onclick={() => void alCopiar()}>
					{copiado ? 'Copiar de nuevo' : 'Copiar código'}
				</Button>
				<Button variant="ghost" onclick={() => void goto('/verificar')}>Ir a verificar</Button>
			</div>
		{:else}
			<p class="mt-2 text-body text-ink-600">
				Este enlace llegó sin código. Abrí el correo de Posta y tocá «Copiar código» otra vez.
			</p>
		{/if}
	</div>
</main>
