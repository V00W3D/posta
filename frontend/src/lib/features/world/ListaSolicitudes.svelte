<!--
  @component ListaSolicitudes
  @description Solicitudes de seguimiento recibidas con Aceptar y Rechazar;
  actualiza la lista y avisa el total sin recargar.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { worldApi } from '$lib/features/world/api';
	import { quitarResuelta } from '$lib/features/world/requests';
	import FilaRed from '$lib/features/world/FilaRed.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';

	type Props = {
		onconteo?: (n: number) => void;
	};

	let { onconteo }: Props = $props();
	let pendientes = $state<string[]>([]);
	let loading = $state(true);
	let fallo = $state(false);

	// Propósito: trae las pendientes; al resolver una se quita de la lista y
	// se avisa el total nuevo. Si falla, se ofrece reintentar.
	const cargar = async () => {
		loading = true;
		fallo = false;
		try {
			const r = await worldApi.misSolicitudes();
			pendientes = r.pendientes.map((p) => p.username);
			onconteo?.(pendientes.length);
		} catch {
			fallo = true;
		} finally {
			loading = false;
		}
	}

	const resuelta = (username: string) => {
		pendientes = quitarResuelta(pendientes, username);
		onconteo?.(pendientes.length);
	}

	onMount(() => void cargar());
</script>

<EstadoVista
	cargando={loading}
	error={fallo ? 'No se pudieron cargar las solicitudes.' : null}
	vacio={pendientes.length === 0}
	titleVacio="Sin solicitudes"
	textVacio="Cuando alguien quiera seguirte o unirse a tu grupo, aparece acá."
	onreintentar={() => cargar()}
>
	<ul class="flex flex-col gap-2">
		{#each pendientes as u (u)}
			<FilaRed
				fila={{ username: u, foto_url: null, bio: null, tipo_cuenta: 'persona' }}
				solicitud={true}
				onresuelta={(n) => resuelta(n)}
			/>
		{/each}
	</ul>
</EstadoVista>
