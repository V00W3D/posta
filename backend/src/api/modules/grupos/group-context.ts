// TYPE: Functional
// ROLE: Shared group permission context for the grupos endpoints.
// RESPONSIBILITY: Resolving esAdmin and contextoGrupo (vigente id, visibility, roles).
// MAIN OPERATION: groupContext is the permission context over a live group.

import { and, eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { grupoMiembros, grupos, roles, users } from '../../../schema.ts';
import { grupoVigenteId, puedeActuarComo } from '../../../modules/grupos/miembros.ts';

/** Admin role of a user (true only for site admins). */
export type GroupContext = {
	gid: string;
	admin: boolean;
	gestor: boolean;
	propio: { rol: string; estado: string } | null;
	visibilidad: string;
};

/** Whether the user is a site admin. */
export const isAdmin = async (userId: string): Promise<boolean> => {
	const f = await orm().select({ rol: roles.name }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, userId)).limit(1);
	return f[0]?.rol === 'admin';
};

/**
 * Permission context of the actor over the live group (404 if missing).
 * Mirrors the old routes helper: vigente id, visibility, admin/gestor flags.
 */
export const groupContext = async (slug: string, userId: string): Promise<GroupContext> => {
	const gid = await grupoVigenteId(slug);
	const gv = await orm().select({ visibilidad: grupos.visibilidad }).from(grupos).where(eq(grupos.id, gid)).limit(1);
	const visibilidad = (gv[0]?.visibilidad ?? 'publico') as string;
	const admin = await isAdmin(userId);
	const gestor = await puedeActuarComo(userId, gid, 'gestionar', admin);
	const m = await orm().select({ rol: grupoMiembros.rol, estado: grupoMiembros.estado }).from(grupoMiembros).where(and(eq(grupoMiembros.grupoId, gid), eq(grupoMiembros.userId, userId))).limit(1);
	return { gid, admin, gestor, propio: m[0] ?? null, visibilidad };
};
