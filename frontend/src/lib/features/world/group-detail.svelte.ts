// TYPE: State
// ROLE: Estado y red del detalle de grupo (datos, vínculo, miembros, postas).
// RESPONSIBILITY: Cargar grupo/membresía/miembros/postas y correr acciones con toast.
// MAIN OPERATION: createGroupDetail(slug) inicial; load() primero; runAction() envuelve mutaciones.

import { goto } from '$app/navigation';
import type { Post } from '$lib/domain/post';
import { classifyError } from '$lib/features/errores';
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

/** Estado con runas del detalle de un grupo (factory: RC-01 prohíbe class/this/new). */
export const createGroupDetail = (slug: string) => {
	let group = $state<Group | null>(null);
	let loading = $state(true);
	let notFound = $state(false);
	let netError = $state(false);
	let membership = $state<Membership>(null);
	let membershipTried = $state(false);
	let members = $state<Member[]>([]);
	let membersForbidden = $state(false);
	let posts = $state<Post[]>([]);
	let loadingPosts = $state(true);
	let hasMore = $state(true);
	let loadingMore = $state(false);
	let acting = $state(false);
	let photo = $state('');

	// Trae el vínculo propio y, si gestiona, la lista de miembros.
	const loadMembership = async (): Promise<void> => {
		try {
			const r = await worldApi.membresiaDe(slug);
			membership = r.membresia;
		} catch {
			membership = null;
		} finally {
			membershipTried = true;
		}
		if (canManageGroup(membership, session.getRole() === 'admin')) await loadMembers();
	};

	// La lista de miembros es solo de gestores; un 403 ajeno no es error.
	const loadMembers = async (): Promise<void> => {
		membersForbidden = false;
		try {
			members = await worldApi.miembrosDe(slug);
		} catch (e) {
			members = [];
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 403)
				membersForbidden = true;
		}
	};

	// Las postas del grupo salen de buscarPostas (?grupo=) paginado.
	const loadPosts = async (): Promise<void> => {
		loadingPosts = true;
		try {
			posts = await worldApi.feed(PAGE, 0, { grupo: slug });
			hasMore = posts.length === PAGE;
		} catch {
			posts = [];
			hasMore = false;
		} finally {
			loadingPosts = false;
		}
	};

	// Trae la página siguiente sin duplicar; la vista muestra el fin.
	const loadMore = async (): Promise<void> => {
		if (loadingMore || !hasMore) return;
		loadingMore = true;
		try {
			const batch = await worldApi.feed(PAGE, posts.length, { grupo: slug });
			posts = [...posts, ...batch];
			hasMore = batch.length === PAGE;
		} finally {
			loadingMore = false;
		}
	};

	// Carga grupo + vínculo propio + postas; 404/410 dan pantalla única sin oráculo.
	const load = async (): Promise<void> => {
		loading = true;
		notFound = false;
		netError = false;
		try {
			group = await worldApi.groupOf(slug);
			photo = group.foto_url ?? '';
			if (session.isAuthenticated()) await loadMembership();
			void loadPosts();
		} catch (e) {
			group = null;
			const status = e instanceof Error && 'status' in e ? (e as { status: number }).status : 0;
			if (classifyError(status) === 'no-disponible') notFound = true;
			else netError = true;
		} finally {
			loading = false;
		}
	};

	// Envuelve una mutación con toast y recarga del vínculo.
	const runAction = async (fn: () => Promise<unknown>, ok: string, bad: string): Promise<void> => {
		acting = true;
		try {
			await fn();
			toast.show('success', ok);
			await loadMembership();
		} catch {
			toast.show('error', bad);
		} finally {
			acting = false;
		}
	};

	// Acción principal según vínculo (unirse / aceptar / salir).
	const mainAction = (): void => {
		if (!session.isAuthenticated()) {
			void goto(`/login?redirect=/grupo/${slug}`);
			return;
		}
		if (!membership)
			void runAction(() => worldApi.solicitarGrupo(slug), 'Solicitud enviada', caida('enviar la solicitud'));
		else if (membership.estado === 'invitado')
			void runAction(() => worldApi.aceptarInvitacion(slug), 'Ya sos parte del grupo', caida('aceptar'));
		else if (membership.estado === 'activo')
			void runAction(() => worldApi.salirGrupo(slug), 'Saliste del grupo', caida('salir'));
	};

	// Salir con el error explicativo del único fundador (409).
	const leaveWithCheck = async (): Promise<void> => {
		acting = true;
		try {
			await worldApi.salirGrupo(slug);
			toast.show('success', 'Saliste del grupo');
			await loadMembership();
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 409)
				toast.show('error', mensajeFundadorUnico());
			else toast.show('error', caida('salir'));
		} finally {
			acting = false;
		}
	};

	// Copia el enlace del grupo al portapapeles.
	const shareLink = async (): Promise<void> => {
		const url = `${window.location.origin}/grupo/${slug}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace copiado');
		} catch {
			toast.show('error', caida('copiar el enlace'));
		}
	};

	return {
		group: () => group,
		loading: () => loading,
		notFound: () => notFound,
		netError: () => netError,
		membership: () => membership,
		membershipTried: () => membershipTried,
		members: () => members,
		membersForbidden: () => membersForbidden,
		posts: () => posts,
		loadingPosts: () => loadingPosts,
		hasMore: () => hasMore,
		loadingMore: () => loadingMore,
		acting: () => acting,
		photo: () => photo,
		load, loadMembership, loadMembers, loadPosts, loadMore, runAction, mainAction, leaveWithCheck, shareLink,
	};
};

