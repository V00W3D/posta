<script lang="ts">
	/**
	 * @component SesionesPage
	 * @description Dispositivos con sesión abierta. Un renglón por dispositivo,
	 * con sus instancias contadas aparte: la misma cuenta abierta dos veces en el
	 * mismo aparato es el mismo aparato.
	 */
	import { ERROR_SESSIONS_LOAD } from '$lib/voz/messages';
	import { goto } from '$app/navigation';
	import { createSessions } from '$lib/features/cuenta';
	import { onSessionSettled, session } from '$lib/stores.svelte';
	import { timeAgo } from '$lib/utils';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import EstadoVista from '$lib/diseno/primitives/ViewState.svelte';
	import DeviceIcon from '$lib/diseno/primitives/DeviceIcon.svelte';
	import PlatformIcon from '$lib/diseno/primitives/PlatformIcon.svelte';

	const st = createSessions();
	// Detalle técnico abierto por dispositivo (clave), para quien quiere ver el UA.
	let tecnicos = $state<string | null>(null);

	const formaTexto = (s: { forma: string; cliente: string }): string => {
		if (s.cliente === 'programa') return 'Programa';
		const forma =
			s.forma === 'movil' ? 'Teléfono' : s.forma === 'tablet' ? 'Tablet' : s.forma === 'escritorio' ? 'Computadora' : '';
		if (!forma) return s.cliente === 'app' ? 'App' : '';
		return s.cliente === 'app' ? `App · ${forma}` : forma;
	};

	let gate = $state({ done: false });
	$effect(() => {
		onSessionSettled(gate, () => {
			if (!session.isAuthenticated()) {
				void goto(`/ingresar?redirect=${encodeURIComponent('/sesiones')}`);
				return;
			}
			void st.load();
		});
	});
</script>

<svelte:head><title>Mis sesiones — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-3 py-4" style="padding-bottom: calc(1.5rem + env(safe-area-inset-bottom));">
	<h1 class="font-display text-xl font-bold text-ink-900">Sesiones abiertas</h1>
	<p class="mt-1 text-body text-ink-600">Si no reconocés un dispositivo, cerralo.</p>

	<EstadoVista
		cargando={st.loading()}
		error={st.failed() ? ERROR_SESSIONS_LOAD : null}
		vacio={st.sessions().length === 0}
		titleVacio="Solo esta sesión"
		textVacio="Cuando entres desde otro dispositivo aparece acá."
		onreintentar={() => st.load()}
	>
		{#if st.sessions().filter((s) => s.instancias.some((i) => !i.actual)).length > 0}
			<div class="mt-4 flex justify-end">
				<Button variant="secondary" size="sm" loading={st.closing() === 'todas'} onclick={() => void st.closeOthers()}>
					Cerrar las demás
				</Button>
			</div>
		{/if}
		<ul class="mt-3 flex flex-col gap-3">
			{#each st.sessions() as s (s.clave)}
				{@const cerrables = s.instancias.filter((i) => !i.actual).length}
				<li class="round-md border border-ink-300 bg-paper-raised p-3">
					<div class="flex items-start gap-3">
						<span class="mt-0.5 text-ink-600"><DeviceIcon forma={s.forma} tamano={24} /></span>
						<div class="min-w-0 flex-1">
							<p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold text-ink-900">
								<span class="truncate">{s.navegador}{s.modelo ? ` · ${s.modelo}` : ''}</span>
								{#if s.actual}
									<span class="round-md bg-brand px-2 py-0.5 text-caption font-bold text-white">Este dispositivo</span>
								{/if}
							</p>
							<p class="mt-0.5 flex items-center gap-1.5 text-caption text-ink-600">
								<PlatformIcon plataforma={s.plataforma} />
								<span>{formaTexto(s) ? `${s.sistema} · ${formaTexto(s)}` : s.sistema}</span>
							</p>
							<p class="mt-1 text-caption text-ink-600">
								{s.instancias.length === 1 ? '1 sesión abierta' : `${s.instancias.length} sesiones abiertas`}
								{#if s.ip}· IP {s.ip}{/if}
							</p>
							<p class="mt-0.5 text-caption text-ink-600">Última vez {timeAgo(s.ultima)}</p>
							<button
								type="button"
								class="mt-1 inline-flex min-h-11 cursor-pointer items-center text-caption font-semibold text-ink-700 hover:text-brand"
								aria-expanded={tecnicos === s.clave}
								onclick={() => (tecnicos = tecnicos === s.clave ? null : s.clave)}
							>
								{tecnicos === s.clave ? 'Ocultar datos técnicos' : 'Ver datos técnicos'}
							</button>
							<ul class="mt-2 flex flex-col gap-1 border-t border-ink-200 pt-2">
								{#each s.instancias as inst, i (inst.family_id)}
									<li class="flex items-center justify-between gap-2 text-caption">
										<span class="min-w-0 truncate text-ink-700">
											{inst.actual ? 'Esta pestaña' : `Sesión ${i + 1}`}
											<span class="text-ink-600">· {timeAgo(inst.ultima)}</span>
										</span>
										{#if !inst.actual && s.instancias.length > 1}
											<button
												type="button"
												class="inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap font-semibold text-ink-700 underline hover:text-brand"
												disabled={st.closing() !== null}
												onclick={() => void st.closeInstance(s, inst)}
											>
												Cerrar esta
											</button>
										{/if}
									</li>
								{/each}
							</ul>
							{#if tecnicos === s.clave}
								<dl class="mt-1 flex flex-col gap-1 text-caption text-ink-600">
									<div><dt class="inline font-semibold">Navegador: </dt><dd class="inline">{s.navegador}</dd></div>
									<div><dt class="inline font-semibold">Sistema: </dt><dd class="inline">{s.sistema}</dd></div>
									<div><dt class="inline font-semibold">Cliente: </dt><dd class="inline">{s.cliente}</dd></div>
									{#if s.modelo}<div><dt class="inline font-semibold">Modelo: </dt><dd class="inline">{s.modelo}</dd></div>{/if}
									<div><dt class="inline font-semibold">Primera vez: </dt><dd class="inline">{timeAgo(s.primera)}</dd></div>
									<div class="mt-1">
										<dt class="font-semibold">Identificación que envía el aparato</dt>
										<dd class="mt-0.5 break-all font-mono text-caption leading-snug">{s.agente || '—'}</dd>
									</div>
								</dl>
							{/if}
						</div>
						{#if cerrables > 0}
							<Button
								variant="secondary"
								size="sm"
								loading={st.closing() === s.clave}
								disabled={st.closing() !== null}
								onclick={() => void st.closeOne(s)}
							>
								Cerrar
							</Button>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	</EstadoVista>
</div>
