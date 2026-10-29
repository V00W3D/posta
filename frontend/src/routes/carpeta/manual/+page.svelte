<!-- TYPE: Functional
ROLE: Manual de usuario (/carpeta/manual): guía de uso con capturas reales.
RESPONSIBILITY: Elegir el contenido del manual de usuario y delegar el paginado en Documento.
MAIN OPERATION: Renderiza Documento con la guía y el registro visual.
-->
<script lang="ts">
	import Documento from '$lib/features/carpeta/Documento.svelte';
	import { MANUAL_SECCIONES } from '$lib/features/carpeta/contenido';
	import { PORTADA_MANUAL } from '$lib/features/carpeta/contenido/portada';
</script>

<Documento
	secciones={MANUAL_SECCIONES}
	portada={PORTADA_MANUAL}
	pieTexto="Posta — Manual de usuario"
	titulo="Manual de usuario — Posta"
/>
