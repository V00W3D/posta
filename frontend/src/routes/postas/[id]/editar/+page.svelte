<!--
TYPE: Functional
ROLE: Edición de posta UI-09 en ruta propia
RESPONSIBILITY: Carga el detalle, exige autoría (ajeno = 404) y monta el editor
MAIN OPERATION: GET /postas/:id + session.esAutor; éxito o 404 van al detalle/feed
-->
<script lang="ts">
	/**
	 * @component EditarPostaPage
	 * @description Ruta `/postas/:id/editar` (UI-09): precarga el editor con la
	 *              posta. Sin sesión va a login con redirect; sin permiso o
	 *              inexistente muestra el 404 del editor.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import PostaEditorPagina from '$lib/features/postas/PostaEditorPagina.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { puedeEditarEnCliente } from '$lib/features/postas/permisoEdicion';
	import type { Posta } from '$lib/domain/posta';

	let id = $derived(page.params.id ?? '');
	const detalle = createResource(() => postasApi.detalle(id));

	let posta = $derived(detalle.data as Posta | null);
	// Propósito: 404 único — no existe, vencida o sin permiso (sin oráculo).
	// Con grupo el backend decide: el cliente deja intentar el editor.
	let sinPermiso = $derived(
		!detalle.loading && (!posta || (posta && session.autenticado && !puedeEditarEnCliente(posta, session.userId)))
	);

	// Propósito: sesión primero (para esAutor), después el detalle.
	onMount(async () => {
		await session.iniciar();
		if (!session.autenticado) {
			await goto(`/login?redirect=/postas/${id}/editar`);
			return;
		}
		await detalle.reload();
	});
</script>

<PostaEditorPagina
	modo="editar"
	inicial={posta}
	cargando={detalle.loading}
	{sinPermiso}
	borradorKey={null}
/>
