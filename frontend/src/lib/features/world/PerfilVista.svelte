<script lang="ts">
/**
 * @component PerfilVista
 * @description Vista única de perfil para usuario y grupo (GRUP-04): foto,
 *              título, bio y atributos visibles. Lo propio de cada uno
 *              (membresía del grupo, editor propio) lo compone la ruta.
 *
 * @prop {string} titulo - Username o nombre del grupo.
 * @prop {string|null} subtitulo - /slug del grupo o null en usuarios.
 * @prop {string|null} foto - URL segura o null (inicial como reserva).
 * @prop {string|null} bio - Bio o null.
 * @prop {Atributo[]} atributos - Datos visibles.
 * @prop {string|null} insignia - Qué distintivo mostrar: persona, empresa o grupo.
 * @prop {boolean} verificado - Insignia de cuenta verificada (solo usuarios).
 */
import EmpresaBadge from '$lib/features/world/EmpresaBadge.svelte';
import EmpresaTienda from '$lib/features/world/EmpresaTienda.svelte';
import VerificadoBadge from '$lib/features/world/VerificadoBadge.svelte';
import { urlSegura } from '$lib/utils/format';

interface Props {
	titulo: string;
	subtitulo?: string | null;
	foto_url?: string | null;
	bio?: string | null;
	atributos?: Array<{ clave: string; valor: string }>;
	insignia?: 'persona' | 'empresa' | 'grupo' | string | null;
	verificado?: boolean;
}

let {
	titulo,
	subtitulo = null,
	foto_url = null,
	bio = null,
	atributos = [],
	insignia = 'persona',
	verificado = false
}: Props = $props();

let foto = $derived(urlSegura(foto_url ?? null));
let inicial = $derived(titulo.trim().charAt(0).toUpperCase() || '?');
let textoBio = $derived(bio?.trim() ? bio.trim() : null);
let esGrupo = $derived(insignia === 'grupo');
let esEmpresa = $derived(!esGrupo && insignia === 'empresa');
// Las claves de tienda ya viven en la ficha EmpresaTienda: no se repiten
// como chips en empresas (en personas no existen: el backend las rechaza).
const RESERVADAS = ['rubro', 'direccion', 'dirección', 'horario', 'contacto'];
let chips = $derived(esEmpresa ? atributos.filter((a) => !RESERVADAS.includes(a.clave)) : atributos);
</script>

<section class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-5" aria-label={esGrupo ? `Grupo ${titulo}` : `Casa de ${titulo}`}>
	<div class="flex items-center gap-3">
		{#if foto}
			<img
				src={foto}
				alt={esGrupo ? `Foto de ${titulo}` : `Foto de ${titulo}`}
				class="h-14 w-14 shrink-0 rounded-full border border-ink-300 object-cover"
			/>
		{:else}
			<span
				class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand font-display text-2xl font-black text-white"
				aria-hidden="true"
			>
				{inicial}
			</span>
		{/if}
		<div class="min-w-0">
			<h1 class="flex items-center gap-1.5 truncate font-display text-2xl font-black text-ink-900">
				{titulo}
				<EmpresaBadge tipo={esGrupo ? 'persona' : insignia} />
				{#if esGrupo}
					<span class="rounded-full bg-ink-900 px-1.5 py-0.5 text-caption font-bold text-white" title="Grupo">Grupo</span>
				{/if}
				{#if !esGrupo}
					<VerificadoBadge mostrar={verificado} />
				{/if}
			</h1>
			{#if subtitulo}
				<p class="text-caption text-ink-600">/{subtitulo}</p>
			{/if}
		</div>
	</div>
	{#if textoBio}
		<p class="mt-2 text-body text-ink-800">{textoBio}</p>
	{/if}
	{#if !esGrupo && insignia === 'empresa'}
		<EmpresaTienda {atributos} />
	{/if}
	{#if chips.length > 0}
		<ul class="mt-3 flex flex-wrap gap-2" aria-label="Datos visibles">
			{#each chips as a (a.clave)}
				<li class="rounded-full border border-ink-300 bg-paper px-2 py-1 text-caption text-ink-700">
					{a.clave}: {a.valor}
				</li>
			{/each}
		</ul>
	{/if}
</section>
