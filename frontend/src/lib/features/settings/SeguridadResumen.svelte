<script lang="ts">
	/**
	 * @component SeguridadResumen
	 * @description Tarjeta Seguridad de /ajustes: enlaza a /cuenta, /verify y /sesiones
	 * sin duplicar formularios; cerrar las demás pide confirmación.
	 */
	import { onMount } from 'svelte';
	import { sessionsApi, accountApi, type SessionActive } from '$lib/features/auth';
	import { timeAgo } from '$lib/utils/format';
	import { session } from '$lib/stores/session.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	let sesiones = $state<SessionActive[]>([]);
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let cerrando = $state(false);
	let cerrandoId = $state<string | null>(null);

	onMount(async () => {
		try {
			sesiones = await sessionsApi.listar();
		} catch {
			error = 'No se pudieron cargar las sesiones.';
		} finally {
			loading = false;
		}
		try {
			contact = await accountApi.contactInfo();
		} catch {
			contact = null;
		}
	});

	// Propósito: cierra una sesión puntual desde la fila; la actual nunca se toca acá.
	const cerrarFila = async (family: string) => {
		cerrandoId = family;
		try {
			await sessionsApi.cerrarUna(family);
			sesiones = sesiones.filter((x) => x.family_id !== family);
			toast.show('success', 'Sesión cerrada');
		} catch (e) {
			toast.error(e, 'cerrar la sesión');
		} finally {
			cerrandoId = null;
		}
	}

	// Propósito: cierra las demás con confirmación; la actual nunca se toca.
	// Si falla, toast con el motivo y la lista queda igual.
	const cerrarOtras = async () => {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Cerrar las demás sesiones',
				message: 'Se cierran todas las sesiones menos esta. ¿Seguís?',
				okLabel: 'Cerrar las demás',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		cerrando = true;
		try {
			await sessionsApi.cerrarOtras();
			sesiones = sesiones.filter((x) => x.actual);
			toast.show('success', 'Sesión cerrada');
		} catch (e) {
			toast.error(e, 'cerrar la sesión');
		} finally {
			cerrando = false;
		}
	}
</script>

<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Contraseña">
	<h2 class="font-display text-lg font-bold text-ink-900">Contraseña</h2>
	<p class="mt-1 text-body text-ink-600">La cambiás desde <a class="font-bold underline" href="/cuenta">Mi cuenta</a>.</p>
</section>

<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Email">
	<h2 class="font-display text-lg font-bold text-ink-900">Email</h2>
	<p class="mt-1 text-body font-bold text-ink-900">{contact?.email ?? '…'}</p>
	<p class="mt-1 text-body text-ink-600">
		{#if (contact?.email_verificado ?? session.getEmailVerificado())}<span class="font-bold text-green-700"><Icon name="Check" /> Verificado</span>{:else}<a class="font-bold underline" href="/verify">Verificar</a>{/if}
		· <a class="font-bold underline" href="/cuenta">Cambiar</a>
	</p>
</section>

<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Teléfono">
	<h2 class="font-display text-lg font-bold text-ink-900">Teléfono</h2>
	<p class="mt-1 text-body font-bold text-ink-900">{contact?.phone ?? 'Sin teléfono cargado'}</p>
	<p class="mt-1 text-body text-ink-600">
		{#if contact?.phone && contact.phone_verificado}<span class="font-bold text-green-700"><Icon name="Check" /> Verificado</span>
			{:else if contact?.phone}<a class="font-bold underline" href="/verify">Verificar</a>{/if}
		{#if contact?.phone} · {/if}<a class="font-bold underline" href="/cuenta">{(contact?.phone ? 'Cambiar' : 'Agregar')}</a>
	</p>
</section>

<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Sesiones">
	<h2 class="font-display text-lg font-bold text-ink-900">Sesiones</h2>
	<h3 class="mt-4 font-display text-base font-bold text-ink-900">Abiertas ahora</h3>
	{#if loading}
		<p class="mt-1 text-body text-ink-600">Cargando sesiones…</p>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-red-700">{error} <a class="font-bold underline" href="/sesiones">Abrir sesiones</a></p>
	{:else if sesiones.length === 0}
		<p class="mt-1 text-body text-ink-600">Sin sesiones. <a class="font-bold underline" href="/sesiones">Ver detalle</a></p>
	{:else}
		<ul class="mt-2 flex flex-col gap-2 text-body">
			{#each sesiones.slice(0, 3) as s (s.family_id)}
				<li class="flex items-center justify-between gap-2">
					<span>{s.navegador} · {s.sistema} · {s.actual ? 'Este dispositivo' : `activa ${timeAgo(s.last_seen_at)}`}</span>
					{#if s.actual}
						<span class="shrink-0 font-bold text-green-700">En uso</span>
					{:else}
						<Button variant="ghost" size="sm" disabled={cerrandoId === s.family_id} onclick={() => void cerrarFila(s.family_id)}>
							{cerrandoId === s.family_id ? 'Cerrando…' : 'Cerrar'}
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
		<div class="mt-2 flex flex-wrap gap-2">
			<Button variant="secondary" onclick={cerrarOtras} disabled={cerrando || sesiones.filter((s) => !s.actual).length === 0}>
				{cerrando ? 'Cerrando…' : 'Cerrar todas las demás'}
			</Button>
			<a class="self-center font-bold underline" href="/sesiones">Ver todas</a>
		</div>
	{/if}
</section>
