<script lang="ts">
	import { ERROR_SESSIONS_LOAD } from '$lib/voz/messages';
	/**
	 * @component SesionesPage
	 * @description Sesiones activas del usuario agrupadas por familia: navegador/SO,
	 * IP, último uso y cuál es la actual. Cierre puntual y de las demás, ambos
	 * con confirmación; la actual se cierra con Cerrar sesión del menú de cuenta.
	 */
	import { goto } from '$app/navigation';
	import { createSessions } from '$lib/features/auth';
	import { session } from '$lib/stores.svelte';
	import { timeAgo } from '$lib/utils';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';

	// Propósito: lista propia con la actual marcada; sin sesión redirige a login.
	// La carga y los cierres viven en el estado compartido (misma lógica que /ajustes).
	const st = createSessions();

	const lastUse = (iso: string): string => timeAgo(iso);

	// Propósito: esperar a session.refresh() del layout antes de decidir;
	// el onMount con isReady() perdía la carrera si la sesión no estaba lista.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (!session.isAuthenticated()) {
				void goto(`/login?redirect=${encodeURIComponent('/sesiones')}`);
				return;
			}
			void st.load();
		}
	});
</script>

<svelte:head><title>Mis sesiones — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Sesiones abiertas</h1>
	<p class="mt-1 text-body text-ink-600">
		Los dispositivos donde tu cuenta está abierta. Si no reconocés alguno, cerralo.
	</p>

	<EstadoVista
		cargando={st.loading()}
		error={st.failed() ? ERROR_SESSIONS_LOAD : null}
		vacio={st.sessions().length === 0}
		titleVacio="Solo esta sesión"
		textVacio="No entraste desde otro dispositivo todavía. Cuando lo hagas, aparece acá."
		onreintentar={() => st.load()}
	>
		{#if st.sessions().filter((s) => !s.actual).length > 0}
			<div class="mt-4 flex justify-end">
				<Button variant="secondary" size="sm" loading={st.closing() === 'todas'} onclick={() => void st.closeOthers()}>
					Cerrar las demás
				</Button>
			</div>
		{/if}
		<ul class="mt-3 flex flex-col gap-3">
			{#each st.sessions() as s (s.family_id)}
				<li class="round-md  border border-ink-300 bg-paper-raised p-3">
					<p class="font-bold text-ink-900">
						{s.navegador} en {s.sistema}
						{#if s.actual}
							<span class="ml-2  bg-brand px-2 py-0.5 text-caption font-bold text-white">
								Esta sesión
							</span>
						{/if}
					</p>
					<p class="mt-1 text-caption text-ink-600">
						Último uso {lastUse(s.last_seen_at)}{s.ip ? ` · IP ${s.ip}` : ''}
					</p>
					{#if !s.actual}
					<div class="mt-2 flex justify-end">
						<Button
							variant="secondary"
							size="sm"
							loading={st.closing() === s.family_id}
							disabled={s.actual || st.closing() !== null}
								onclick={() => void st.closeOne(s)}
						>
							Cerrar
						</Button>
					</div>
					{/if}
				</li>
			{/each}
		</ul>
	</EstadoVista>
</div>
