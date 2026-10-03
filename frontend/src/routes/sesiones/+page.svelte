<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component SesionesPage
	 * @description Sesiones activas del usuario agrupadas por familia: navegador/SO,
	 *              IP, último uso y cuál es la actual. Cierre puntual, de las demás
	 *              (con confirmación) y de la actual (equivale al logout).
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { sesionesApi, type SesionActiva } from '$lib/features/auth/api';
	import { puedeCerrarSesion } from '$lib/features/ajustes/seguridad';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';

	let sesiones = $state<SesionActiva[]>([]);
	let cargando = $state(true);
	let fallo = $state(false);
	let cerrando = $state<string | null>(null);

	// Propósito: lista propia con la actual marcada; sin sesión redirige a login.
	// Si falla, muestra reintento sin romper el resto.
	const cargar = async () => {
		cargando = true;
		fallo = false;
		try {
			sesiones = await sesionesApi.listar();
		} catch {
			sesiones = [];
			fallo = true;
		} finally {
			cargando = false;
		}
	}

	// Propósito: cerrar puntual con toast; la actual no se cierra desde la lista
	// (CA-UI-14-01): se sale con Cerrar sesión del masthead, no desde acá.
	const cerrarUna = async (s: SesionActiva) => {
		if (!puedeCerrarSesion(s.actual)) {
			toast.show('error', 'Esa es tu sesión actual. Usá Cerrar sesión para salir.');
			return;
		}
		cerrando = s.family_id;
		try {
			await sesionesApi.cerrarUna(s.family_id);
			toast.show('success', 'Sesión cerrada');
			sesiones = sesiones.filter((x) => x.family_id !== s.family_id);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('cerrar la sesión'));
		} finally {
			cerrando = null;
		}
	}

	// Propósito: cerrar las demás con confirmación; la actual nunca se toca.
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
		cerrando = 'todas';
		try {
			await sesionesApi.cerrarOtras();
			toast.show('success', 'Sesión cerrada');
			sesiones = sesiones.filter((x) => x.actual);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudieron cerrar las sesiones');
		} finally {
			cerrando = null;
		}
	}

	const fecha = (iso: string): string => {
		try {
			return new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
		} catch {
			return iso;
		}
	}

	onMount(() => {
		if (session.getListo() && !session.getAutenticado()) {
			void goto(`/login?redirect=${encodeURIComponent('/sesiones')}`);
			return;
		}
		void cargar();
	});
</script>

<svelte:head><title>Mis sesiones — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Sesiones abiertas</h1>
	<p class="mt-1 text-body text-ink-600">
		Los dispositivos donde tu cuenta está abierta. Si no reconocés alguno, cerralo.
	</p>

	<EstadoVista
		cargando={cargando}
		error={fallo ? 'No se pudieron cargar las sesiones.' : null}
		vacio={sesiones.length === 0}
		tituloVacio="Sin sesiones"
		textoVacio="No hay sesiones abiertas."
		onreintentar={() => cargar()}
	>
		{#if sesiones.filter((s) => !s.actual).length > 0}
			<div class="mt-4 flex justify-end">
				<Button variant="secondary" size="sm" loading={cerrando === 'todas'} onclick={() => void cerrarOtras()}>
					Cerrar las demás
				</Button>
			</div>
		{/if}
		<ul class="mt-3 flex flex-col gap-3">
			{#each sesiones as s (s.family_id)}
				<li class="rounded-md border border-ink-300 bg-paper-raised p-3">
					<p class="font-bold text-ink-900">
						{s.navegador} en {s.sistema}
						{#if s.actual}
							<span class="ml-2 rounded-full bg-brand px-2 py-0.5 text-caption font-bold text-white">
								Esta sesión
							</span>
						{/if}
					</p>
					<p class="mt-1 text-caption text-ink-600">
						IP {s.ip ?? 'desconocida'} · último uso {fecha(s.last_seen_at)}
					</p>
					<div class="mt-2 flex justify-end">
						<Button
							variant="secondary"
							size="sm"
							loading={cerrando === s.family_id}
							disabled={!puedeCerrarSesion(s.actual) || cerrando !== null}
							title={s.actual ? 'Es tu sesión actual: usá Cerrar sesión para salir' : 'Cerrar esta sesión'}
							onclick={() => void cerrarUna(s)}
						>
							{s.actual ? 'Sesión actual' : 'Cerrar'}
						</Button>
					</div>
				</li>
			{/each}
		</ul>
	</EstadoVista>
</main>
