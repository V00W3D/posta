// TYPE: State
// ROLE: Estado y red del detalle de grupo (datos, vínculo, miembros, postas).
// RESPONSIBILITY: Cargar grupo/membresía/miembros/postas y correr acciones con toast.
// MAIN OPERATION: load() inicial; runAction() envuelve mutaciones con recarga del vínculo.

import { goto } from '$app/navigation';
import type { Post } from '$lib/domain/post';
import { classifyError } from '$lib/features/errores/clasificar';
import { worldApi } from '$lib/features/world/api';
import { session } from '$lib/stores/session.svelte';
import { toast } from '$lib/stores/toast.svelte';
import { caida } from '$lib/voz/messages';
import { mensajeFundadorUnico } from '../../../routes/grupos/adminGrupo';

const PAGE = 20;

type Membership = { rol: string; estado: string } | null;
type Member = { username: string; rol: string; estado: string };
type Group = Awaited<ReturnType<typeof worldApi.groupOf>>;

/** True si el vínculo permite gestionar (dueño/admin del grupo o admin del sitio). */
export const canManageGroup = (membership: Membership, isSiteAdmin: boolean): boolean => {
	if (isSiteAdmin) return true;
	if (!membership || membership.estado !== 'activo') return false;
	return membership.rol === 'owner' || membership.rol === 'admin';
};

/** Estado con runas del detalle de un grupo. */
export class GroupDetail {
	slug = $state('');
	group = $state<Group | null>(null);
	loading = $state(true);
	notFound = $state(false);
	netError = $state(false);
	membership = $state<Membership>(null);
	members = $state<Member[]>([]);
	membersForbidden = $state(false);
	posts = $state<Post[]>([]);
	loadingPosts = $state(true);
	hasMore = $state(true);
	loadingMore = $state(false);
	acting = $state(false);
	photo = $state('');

	constructor(slug: string) {
		this.slug = slug;
	}

	// Carga grupo + vínculo propio + postas; 404/410 dan pantalla única sin oráculo.
	async load(): Promise<void> {
		this.loading = true;
		this.notFound = false;
		this.netError = false;
		try {
			this.group = await worldApi.groupOf(this.slug);
			this.photo = this.group.foto_url ?? '';
			if (session.getAutenticado()) await this.loadMembership();
			void this.loadPosts();
		} catch (e) {
			this.group = null;
			const status = e instanceof Error && 'status' in e ? (e as { status: number }).status : 0;
			if (classifyError(status) === 'no-disponible') this.notFound = true;
			else this.netError = true;
		} finally {
			this.loading = false;
		}
	}

	// Trae el vínculo propio y, si gestiona, la lista de miembros.
	async loadMembership(): Promise<void> {
		try {
			const r = await worldApi.membresiaDe(this.slug);
			this.membership = r.membresia;
		} catch {
			this.membership = null;
		}
		if (canManageGroup(this.membership, session.getRole() === 'admin')) await this.loadMembers();
	}

	// La lista de miembros es solo de gestores; un 403 ajeno no es error.
	async loadMembers(): Promise<void> {
		this.membersForbidden = false;
		try {
			this.members = await worldApi.miembrosDe(this.slug);
		} catch (e) {
			this.members = [];
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 403)
				this.membersForbidden = true;
		}
	}

	// Las postas del grupo salen de buscarPostas (?grupo=) paginado.
	async loadPosts(): Promise<void> {
		this.loadingPosts = true;
		try {
			this.posts = await worldApi.feed(PAGE, 0, { grupo: this.slug });
			this.hasMore = this.posts.length === PAGE;
		} catch {
			this.posts = [];
			this.hasMore = false;
		} finally {
			this.loadingPosts = false;
		}
	}

	// Trae la página siguiente sin duplicar; la vista muestra el fin.
	async loadMore(): Promise<void> {
		if (this.loadingMore || !this.hasMore) return;
		this.loadingMore = true;
		try {
			const batch = await worldApi.feed(PAGE, this.posts.length, { grupo: this.slug });
			this.posts = [...this.posts, ...batch];
			this.hasMore = batch.length === PAGE;
		} finally {
			this.loadingMore = false;
		}
	}

	// Envuelve una mutación con toast y recarga del vínculo.
	async runAction(fn: () => Promise<unknown>, ok: string, bad: string): Promise<void> {
		this.acting = true;
		try {
			await fn();
			toast.show('success', ok);
			await this.loadMembership();
		} catch {
			toast.show('error', bad);
		} finally {
			this.acting = false;
		}
	}

	// Acción principal según vínculo (unirse / aceptar / salir).
	mainAction(): void {
		if (!session.getAutenticado()) {
			void goto(`/login?redirect=/grupo/${this.slug}`);
			return;
		}
		if (!this.membership)
			void this.runAction(() => worldApi.solicitarGrupo(this.slug), 'Solicitud enviada', caida('enviar la solicitud'));
		else if (this.membership.estado === 'invitado')
			void this.runAction(() => worldApi.aceptarInvitacion(this.slug), 'Ya sos parte del grupo', caida('aceptar'));
		else if (this.membership.estado === 'activo')
			void this.runAction(() => worldApi.salirGrupo(this.slug), 'Saliste del grupo', caida('salir'));
	}

	// Salir con el error explicativo del único fundador (409).
	async leaveWithCheck(): Promise<void> {
		this.acting = true;
		try {
			await worldApi.salirGrupo(this.slug);
			toast.show('success', 'Saliste del grupo');
			await this.loadMembership();
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 409)
				toast.show('error', mensajeFundadorUnico());
			else toast.show('error', caida('salir'));
		} finally {
			this.acting = false;
		}
	}

	// Copia el enlace del grupo al portapapeles.
	async shareLink(): Promise<void> {
		const url = `${window.location.origin}/grupo/${this.slug}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace copiado');
		} catch {
			toast.show('error', caida('copiar el enlace'));
		}
	}
}
