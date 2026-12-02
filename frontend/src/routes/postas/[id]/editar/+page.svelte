<!--
TYPE: Functional
ROLE: Edición de posta UI-09 en ruta propia
RESPONSIBILITY: Carga el detalle, exige autoría (ajeno = 404) y monta el editor
MAIN OPERATION: GET /postas/:id + session.esAutor; éxito o 404 van al detalle/inicio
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
	import { createResource } from '$lib/nucleo/async.svelte';
	import { postsApi } from '$lib/features/postas/api';
	import PostEditorPage from '$lib/features/postas/PostEditorPage.svelte';
	import { session } from '$lib/stores.svelte';
	import {puedeEditarEnCliente} from '$lib/features/postas/permisoEdicion';
	import type { Post } from '$lib/dominio/post';

	let id = $derived(page.params.id ?? '');
	const detalle = createResource(() => postsApi.detalle(id));

	let post = $derived(detalle.getData() as Post | null);
	// Propósito: 404 único — no existe, vencida o sin permiso (sin oráculo).
	// Con grupo el backend decide: el cliente deja intentar el editor.
	let sinPermiso = $derived(
		!detalle.getLoading() && (!post || (post && session.isAuthenticated() && !puedeEditarEnCliente(post, session.getUserId())))
	);

	// Propósito: sesión primero (para esAutor), después el detalle.
	onMount(async () => {
		await session.refresh();
		if (!session.isAuthenticated()) {
			await goto(`/ingresar?redirect=/postas/${id}/editar`);
			return;
		}
		await detalle.reload();
	});
</script>

<PostEditorPage
	mode="editar"
	initial={post}
	loading={detalle.getLoading()}
	{sinPermiso}
	borradorKey={null}
/>
