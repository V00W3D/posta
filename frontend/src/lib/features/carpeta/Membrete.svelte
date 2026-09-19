<script lang="ts">
	/**
	 * @component Membrete
	 * @description Encabezado institucional de cada página de la carpeta:
	 *              logo UTN-FRT arriba a la izquierda + dependencia.
	 */

	import logoUtn from '$lib/assets/utn-tuc.png';
</script>

<div class="membrete">
	<img src={logoUtn} alt="UTN Facultad Regional Tucumán" />
	<span>UTN · Facultad Regional Tucumán — TUP</span>
</div>

<style>
	.membrete {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 1.5rem;
	}
	.membrete img {
		height: 2.2rem;
		width: auto;
	}
	.membrete span {
		font-size: var(--text-micro);
		font-weight: 600;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: var(--color-ink-600);
	}
	@media print {
		.membrete img {
			height: 1.9rem;
		}
	}
</style>
