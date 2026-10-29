<!-- TYPE: Functional
ROLE: Manual técnico (/carpeta/fuente): portada, índice y secciones del proyecto.
RESPONSIBILITY: Elegir el contenido del manual técnico y delegar el paginado en Documento.
MAIN OPERATION: Renderiza Documento con las secciones técnicas y su portada.
-->
<script lang="ts">
	import Documento from '$lib/features/carpeta/Documento.svelte';
	import { SECCIONES } from '$lib/features/carpeta/contenido';
	import { PORTADA } from '$lib/features/carpeta/contenido/portada';
</script>

<Documento
	secciones={SECCIONES}
	portada={PORTADA}
	pieTexto="Posta — Manual técnico"
	titulo="Manual técnico — Posta"
/>
