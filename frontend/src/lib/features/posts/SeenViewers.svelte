<!--
TYPE: Functional
ROLE: Lista discreta de quiénes vieron (POST-16, solo la ve el autor)
RESPONSIBILITY: Dibujar los usernames que vieron la posta, nada más
MAIN OPERATION: Renderiza la lista si el padre la pasa (únicamente cuando soy el autor)
-->
<script lang="ts">
	/**
	 * @component SeenViewers
	 * @description Lista discreta de quiénes vieron (POST-16, estilo
	 *              WhatsApp): solo se dibuja si el padre la pasa
	 *              (únicamente cuando soy el autor). Nadie más ve nada.
	 */

	type Props = {
		viewers?: string[] | null;
	};

	let { viewers = null }: Props = $props();
</script>

{#if viewers && viewers.length}
	<p class="visto" aria-label="Quiénes vieron (solo visible para vos, autor)">
		Visto por {viewers.map((u) => `@${u}`).join(', ')}
	</p>
{/if}

<style>
	.visto {
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
</style>
