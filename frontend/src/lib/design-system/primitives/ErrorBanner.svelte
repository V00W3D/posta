<script lang="ts">
	/**
	 * @component ErrorBanner
	 * @description Banner de error de formularios auth: borde danger + icono con role=alert.
	 */
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	interface Props {
		message: string;
	}

	let { message }: Props = $props();
</script>

<p
	role="alert"
	class="flex items-start gap-2 border border-danger px-3 py-2 text-caption text-danger"
>
	<Icono nombre="TriangleAlert" clase="mt-0.5 shrink-0" />
	{message}
</p>
