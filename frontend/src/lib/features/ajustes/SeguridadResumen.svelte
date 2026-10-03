<script lang="ts">
	/**
	 * @component SeguridadResumen
	 * @description Tarjeta Seguridad de /ajustes: enlaza a /cuenta, /verify y /sesiones
	 *              sin duplicar formularios; cerrar las demás pide confirmación.
	 */
	import { onMount } from 'svelte';
	import { sesionesApi, type SesionActiva } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	let sesiones = $state<SesionActiva[]>([]);
	let cargando = $state(true);
	let error = $state<string | null>(null);
	let cerrando = $state(false);

	onMount(async () => {
		try {
			sesiones = await sesionesApi.listar();
		} catch {
			error = 'No se pudieron cargar las sesiones.';
		} finally {
			cargando = false;
		}
	});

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
			await sesionesApi.cerrarOtras();
			sesiones = sesiones.filter((x) => x.actual);
			toast.show('success', 'Sesión cerrada');
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudieron cerrar');
		} finally {
			cerrando = false;
		}
	}
</script>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Contraseña">
	<h2 class="font-display text-lg font-bold text-ink-900">Contraseña</h2>
	<p class="mt-1 text-body text-ink-600"><a class="font-bold underline" href="/cuenta">Cambiar</a> — te pide la clave actual.</p>
</section>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Email">
	<h2 class="font-display text-lg font-bold text-ink-900">Email</h2>
	<p class="mt-1 text-body text-ink-600">
		{#if session.getEmailVerificado()}<span class="font-bold text-green-700"><Icono nombre="Check" /> Verificado</span>{:else}<a class="font-bold underline" href="/verify">Sin verificar: verificar</a>{/if}
		· <a class="font-bold underline" href="/cuenta">Cambiar</a> — te pide la clave actual.
	</p>
</section>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Teléfono">
	<h2 class="font-display text-lg font-bold text-ink-900">Teléfono</h2>
	<p class="mt-1 text-body text-ink-600"><a class="font-bold underline" href="/verify">Verificar en /verify</a> · <a class="font-bold underline" href="/cuenta">Cambiar</a></p>
</section>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Seguridad">
	<h2 class="font-display text-lg font-bold text-ink-900">Seguridad</h2>
	<ul class="mt-2 flex flex-col gap-2 text-body">
		<li><a class="font-bold underline" href="/cuenta">Cambiar contraseña, email y teléfono</a> — te pide la clave actual.</li>
		<li><a class="font-bold underline" href="/verify">Verificar email y teléfono</a> — códigos de 6 dígitos.</li>
	</ul>
	<h3 class="mt-4 font-display text-base font-bold text-ink-900">Sesiones abiertas</h3>
	{#if cargando}
		<p class="mt-1 text-body text-ink-600">Cargando sesiones…</p>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-red-700">{error} <a class="font-bold underline" href="/sesiones">Abrir sesiones</a></p>
	{:else if sesiones.length === 0}
		<p class="mt-1 text-body text-ink-600">Sin sesiones. <a class="font-bold underline" href="/sesiones">Ver detalle</a></p>
	{:else}
		<ul class="mt-2 flex flex-col gap-2 text-body">
			{#each sesiones.slice(0, 3) as s (s.family_id)}
				<li class="flex items-center justify-between gap-2">
					<span>{s.navegador} · {s.sistema} · {s.actual ? 'Este dispositivo' : s.last_seen_at}</span>
					<a class="font-bold underline" href="/sesiones">Cerrar</a>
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
