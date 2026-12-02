<!--
TYPE: Functional
ROLE: Lista privada de asistentes de un evento (AUD-eventos, solo autor).
RESPONSIBILITY: Muestra confirmadas y pendientes; aprueba o rechaza solicitudes.
MAIN OPERATION: Ninguna propia; sale por attendanceApi.
-->
<script lang="ts">
	import { attendanceApi } from '$lib/features/postas';
	import { toast } from '$lib/stores.svelte';

	type Attendee = { user_id: string; username: string; estado: string; creado_en: string };

	type Props = {
		postId: string;
	};

	let { postId }: Props = $props();

	let attendees = $state<Attendee[]>([]);
	let loading = $state(true);

	$effect(() => {
		(async () => {
			try {
				const r = await attendanceApi.list(postId);
				attendees = r.asistentes;
			} catch (err) {
				toast.error(err, 'cargar la lista.');
			} finally {
				loading = false;
			}
		})();
	});

	const decide = async (userId: string, status: 'confirmada' | 'rechazada'): Promise<void> => {
		try {
			await attendanceApi.decide(postId, userId, status);
			attendees = attendees.map((a) => (a.user_id === userId ? { ...a, estado: status } : a));
		} catch (err) {
			toast.error(err, 'decide la entrada.');
		}
	};

	const confirmadas = $derived(attendees.filter((a) => a.estado === 'confirmada'));
	const pendientes = $derived(attendees.filter((a) => a.estado === 'pendiente'));
	const rechazadas = $derived(attendees.filter((a) => a.estado === 'rechazada'));
</script>

<section aria-label="Asistentes">
	<h3>Van {confirmadas.length}{pendientes.length > 0 ? ` (+${pendientes.length} por aprobar)` : ''}</h3>
	{#if loading}
		<p>Cargando…</p>
	{:else if attendees.length === 0}
		<p>Nadie confirmó todavía. Compartí el evento para llenarlo.</p>
	{:else}
		<ul>
			{#each confirmadas as a (a.user_id)}
				<li>@{a.username}</li>
			{/each}
			{#each pendientes as a (a.user_id)}
				<li>
					@{a.username} quiere ir
					{' '}<button type="button" onclick={() => void decide(a.user_id, 'confirmada')}>Aprobar</button>
					{' '}<button type="button" onclick={() => void decide(a.user_id, 'rechazada')}>Rechazar</button>
				</li>
			{/each}
			{#each rechazadas as a (a.user_id)}
				<li>
					@{a.username} (rechazado)
					{' '}<button type="button" onclick={() => void decide(a.user_id, 'confirmada')}>Aprobar igual</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>
